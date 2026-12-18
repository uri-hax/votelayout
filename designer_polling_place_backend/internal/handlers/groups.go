package handlers

import (
	"errors"
	"math/rand"
	"net/http"
	"time"

	"github.com/google/uuid"

	"voting-go/internal/auth"
	"voting-go/internal/models"

	"github.com/labstack/echo/v4"
	"gorm.io/gorm"
)

type GroupHandler struct {
	DB        *gorm.DB
	JWTSecret string
}

type CreateGroupRequest struct {
	Name        string  `json:"name"`
	Description *string `json:"description"`
	IsPublic    bool    `json:"is_public"`
}

type UpdateGroupRequest struct {
	Name        *string `json:"name"`
	Description *string `json:"description"`
	IsPublic    *bool   `json:"is_public"`
}

type JoinGroupRequest struct {
	GroupPid string  `json:"group_pid"`
	JoinCode *string `json:"join_code"`
}

// GET /api/v0/groups/list
// Returns all public, active groups.
// Requires authentication.
func (h *GroupHandler) ListPublicGroups(c echo.Context) error {
	_, err := auth.GetUserFromToken(c, h.DB, h.JWTSecret)
	if err != nil {
		return c.JSON(http.StatusUnauthorized, map[string]string{
			"error": err.Error(),
		})
	}

	var groups []models.Group

	if err := h.DB.Where("is_public = ? AND active = ?", true, true).Find(&groups).Error; err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{
			"error": "failed to list groups",
		})
	}

	return c.JSON(http.StatusOK, groups)
}

// POST /api/v0/groups/create
// Creates a new group and assigns Owner permission to the creator.
func (h *GroupHandler) CreateGroup(c echo.Context) error {
	user, err := auth.GetUserFromToken(c, h.DB, h.JWTSecret)
	if err != nil {
		return c.JSON(http.StatusUnauthorized, map[string]string{
			"error": err.Error(),
		})
	}

	var req CreateGroupRequest
	if err := c.Bind(&req); err != nil {
		return c.JSON(http.StatusBadRequest, map[string]string{
			"error": "invalid request",
		})
	}

	if req.Name == "" {
		return c.JSON(http.StatusBadRequest, map[string]string{
			"error": "name is required",
		})
	}

	now := time.Now()

	group := models.Group{
		CreatedByID: user.Pid.String(),
		CreatedAt:   now,
		UpdatedAt:   now,
		Pid:         uuid.New(),
		Name:        req.Name,
		Description: req.Description,
		IsPublic:    req.IsPublic,
		JoinCode:    randomJoinCode(6),
		Active:      true,
	}

	if err := h.DB.Create(&group).Error; err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{
			"error": "failed to create group",
		})
	}

	perm := models.GroupPermission{
		GroupID:      group.ID,
		PermissionID: models.PermissionOwner,
		GrantedToID:  user.ID,
		GrantedByID:  user.ID,
		Active:       true,
	}

	if err := h.DB.Create(&perm).Error; err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{
			"error": "failed to create owner permission",
		})
	}

	return c.JSON(http.StatusOK, group)
}

// GET /api/v0/groups/:group_pid
// Returns a group if the user has at least Read permission.
func (h *GroupHandler) GetGroup(c echo.Context) error {
	user, err := auth.GetUserFromToken(c, h.DB, h.JWTSecret)
	if err != nil {
		return c.JSON(http.StatusUnauthorized, map[string]string{
			"error": err.Error(),
		})
	}

	groupPid := c.Param("group_pid")
	group, err := h.getGroupByPid(groupPid)
	if err != nil {
		if httpErr, ok := err.(*echo.HTTPError); ok {
			return c.JSON(httpErr.Code, map[string]string{
				"error": httpErr.Message.(string),
			})
		}
		return c.JSON(http.StatusInternalServerError, map[string]string{
			"error": "failed to get group",
		})
	}

	//check read permission
	allowed, err := h.CheckGroupPermission(user.ID, group.ID, models.PermissionRead)
	if err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{
			"error": "permission check failed",
		})
	}

	if !allowed {
		return c.JSON(http.StatusForbidden, map[string]string{
			"error": "you don't have access to this resource",
		})
	}

	//return group
	return c.JSON(http.StatusOK, group)
}

// PUT /api/v0/groups/:group_pid
// Updates group fields (name, description, visibility).
// Requires Owner permission.
func (h *GroupHandler) UpdateGroup(c echo.Context) error {
	user, err := auth.GetUserFromToken(c, h.DB, h.JWTSecret)
	if err != nil {
		return c.JSON(http.StatusUnauthorized, map[string]string{"error": err.Error()})
	}

	group, err := h.getGroupByPid(c.Param("group_pid"))
	if err != nil {
		if httpErr, ok := err.(*echo.HTTPError); ok {
			return c.JSON(httpErr.Code, map[string]string{"error": httpErr.Message.(string)})
		}
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "failed to get group"})
	}

	allowed, err := h.CheckGroupPermission(user.ID, group.ID, models.PermissionOwner)
	if err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "permission check failed"})
	}
	if !allowed {
		return c.JSON(http.StatusForbidden, map[string]string{"error": "you don't have access"})
	}

	var req UpdateGroupRequest
	if err := c.Bind(&req); err != nil {
		return c.JSON(http.StatusBadRequest, map[string]string{"error": "invalid request"})
	}

	if req.Name != nil {
		group.Name = *req.Name
	}
	if req.Description != nil {
		group.Description = req.Description
	}
	if req.IsPublic != nil {
		group.IsPublic = *req.IsPublic
	}

	if err := h.DB.Save(&group).Error; err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "failed to update group"})
	}

	return c.JSON(http.StatusOK, group)
}

// DELETE /api/v0/groups/:group_pid
// Soft deletes a group by setting active = false.
// Requires Owner permission.
func (h *GroupHandler) DeleteGroup(c echo.Context) error {
	user, err := auth.GetUserFromToken(c, h.DB, h.JWTSecret)
	if err != nil {
		return c.JSON(http.StatusUnauthorized, map[string]string{"error": err.Error()})
	}

	group, err := h.getGroupByPid(c.Param("group_pid"))
	if err != nil {
		if httpErr, ok := err.(*echo.HTTPError); ok {
			return c.JSON(httpErr.Code, map[string]string{"error": httpErr.Message.(string)})
		}
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "failed to get group"})
	}

	allowed, err := h.CheckGroupPermission(user.ID, group.ID, models.PermissionOwner)
	if err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "permission check failed"})
	}
	if !allowed {
		return c.JSON(http.StatusForbidden, map[string]string{"error": "you don't have access"})
	}

	group.Active = false

	if err := h.DB.Save(&group).Error; err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "failed to delete group"})
	}

	return c.JSON(http.StatusOK, map[string]string{"message": "group deleted"})
}

// POST /api/v0/groups/join
// Joins a group with Read permission.
// Requires valid join code if the group is private.
func (h *GroupHandler) JoinGroup(c echo.Context) error {
	user, err := auth.GetUserFromToken(c, h.DB, h.JWTSecret)
	if err != nil {
		return c.JSON(http.StatusUnauthorized, map[string]string{"error": err.Error()})
	}

	var req JoinGroupRequest
	if err := c.Bind(&req); err != nil {
		return c.JSON(http.StatusBadRequest, map[string]string{"error": "invalid request"})
	}

	group, err := h.getGroupByPid(req.GroupPid)
	if err != nil {
		if httpErr, ok := err.(*echo.HTTPError); ok {
			return c.JSON(httpErr.Code, map[string]string{"error": httpErr.Message.(string)})
		}
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "failed to get group"})
	}

	// check join code if private
	if !group.IsPublic {
		if req.JoinCode == nil || *req.JoinCode != group.JoinCode {
			return c.JSON(http.StatusForbidden, map[string]string{"error": "invalid join code"})
		}
	}

	// check if already in group
	existing, err := h.GetUserGroupPermission(user.ID, group.ID)
	if err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "permission check failed"})
	}
	if existing != models.PermissionNone {
		return c.JSON(http.StatusConflict, map[string]string{"error": "already in group"})
	}

	perm := models.GroupPermission{
		GroupID:      group.ID,
		PermissionID: models.PermissionRead,
		GrantedToID:  user.ID,
		GrantedByID:  user.ID,
		Active:       true,
	}

	if err := h.DB.Create(&perm).Error; err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "failed to join group"})
	}

	return c.JSON(http.StatusOK, map[string]string{"message": "joined group"})
}

// randomJoinCode generates a numeric join code of given length.
func randomJoinCode(length int) string {
	const digits = "0123456789"
	b := make([]byte, length)
	for i := range b {
		b[i] = digits[rand.Intn(len(digits))]
	}
	return string(b)
}

// getGroupByPid retrieves an active group by UUID.
// Returns 403 if not found or invalid to prevent enumeration.
func (h *GroupHandler) getGroupByPid(groupPid string) (*models.Group, error) {
	pid, err := uuid.Parse(groupPid)
	if err != nil {
		return nil, echo.NewHTTPError(http.StatusForbidden, "you don't have access to this resource")
	}

	var group models.Group
	if err := h.DB.
		Where("pid = ? AND active = ?", pid, true).
		First(&group).Error; err != nil {

		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, echo.NewHTTPError(http.StatusForbidden, "you don't have access to this resource")
		}
		return nil, echo.NewHTTPError(http.StatusInternalServerError, "failed to get group")
	}

	return &group, nil
}
