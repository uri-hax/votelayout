package handlers

import (
	"errors"
	"net/http"

	"voting-go/internal/auth"
	"voting-go/internal/models"

	"github.com/labstack/echo/v4"
	"gorm.io/gorm"
)

type GroupPermissionHandler struct {
	DB        *gorm.DB
	JWTSecret string
}

// POST /api/v0/group_permissions/grant
// Grants a permission level to a user in a group.
// Requires the requesting user to be Owner of the group.
func (h *GroupPermissionHandler) GrantPermission(c echo.Context) error {
	user, err := auth.GetUserFromToken(c, h.DB, h.JWTSecret)
	if err != nil {
		return c.JSON(http.StatusUnauthorized, map[string]string{"error": err.Error()})
	}

	var req struct {
		GrantedToID int32  `json:"granted_to_id"`
		GroupPid    string `json:"group_pid"`
		Permission  int32  `json:"permission"`
	}

	if err := c.Bind(&req); err != nil {
		return c.JSON(http.StatusBadRequest, map[string]string{"error": "invalid request"})
	}

	groupHandler := GroupHandler{DB: h.DB, JWTSecret: h.JWTSecret}
	group, err := groupHandler.getGroupByPid(req.GroupPid)
	if err != nil {
		if httpErr, ok := err.(*echo.HTTPError); ok {
			return c.JSON(httpErr.Code, map[string]string{"error": httpErr.Message.(string)})
		}
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "failed to get group"})
	}

	allowed, err := groupHandler.CheckGroupPermission(user.ID, group.ID, models.PermissionOwner)
	if err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "permission check failed"})
	}
	if !allowed {
		return c.JSON(http.StatusForbidden, map[string]string{"error": "no permission"})
	}

	perm := models.GroupPermission{
		GroupID:      group.ID,
		PermissionID: req.Permission,
		GrantedToID:  req.GrantedToID,
		GrantedByID:  user.ID,
		Active:       true,
	}

	if err := h.DB.Create(&perm).Error; err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "failed to grant"})
	}

	return c.JSON(http.StatusOK, map[string]string{"message": "granted"})
}

// POST /api/v0/group_permissions/revoke
// Revokes (disables) a user's permission in a group.
// Sets active = false instead of deleting the row.
// Requires Owner permission.
func (h *GroupPermissionHandler) RevokePermission(c echo.Context) error {
	user, err := auth.GetUserFromToken(c, h.DB, h.JWTSecret)
	if err != nil {
		return c.JSON(http.StatusUnauthorized, map[string]string{"error": err.Error()})
	}

	var req struct {
		RevokedFromID int32  `json:"revoked_from_id"`
		GroupPid      string `json:"group_pid"`
	}

	if err := c.Bind(&req); err != nil {
		return c.JSON(http.StatusBadRequest, map[string]string{"error": "invalid request"})
	}

	groupHandler := GroupHandler{DB: h.DB, JWTSecret: h.JWTSecret}
	group, err := groupHandler.getGroupByPid(req.GroupPid)
	if err != nil {
		if httpErr, ok := err.(*echo.HTTPError); ok {
			return c.JSON(httpErr.Code, map[string]string{"error": httpErr.Message.(string)})
		}
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "failed to get group"})
	}

	allowed, err := groupHandler.CheckGroupPermission(user.ID, group.ID, models.PermissionOwner)
	if err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "permission check failed"})
	}
	if !allowed {
		return c.JSON(http.StatusForbidden, map[string]string{"error": "no permission"})
	}

	if err := h.DB.
		Model(&models.GroupPermission{}).
		Where("group_id = ? AND granted_to_id = ?", group.ID, req.RevokedFromID).
		Update("active", false).Error; err != nil {

		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "failed to revoke"})
	}

	return c.JSON(http.StatusOK, map[string]string{"message": "revoked"})
}

// POST /api/v0/group_permissions/check
// Returns whether the current user has a given permission in a group.
func (h *GroupPermissionHandler) CheckPermission(c echo.Context) error {
	user, err := auth.GetUserFromToken(c, h.DB, h.JWTSecret)
	if err != nil {
		return c.JSON(http.StatusUnauthorized, map[string]string{"error": err.Error()})
	}

	var req struct {
		GroupPid   string `json:"group_pid"`
		Permission int32  `json:"permission"`
	}

	if err := c.Bind(&req); err != nil {
		return c.JSON(http.StatusBadRequest, map[string]string{"error": "invalid request"})
	}

	groupHandler := GroupHandler{DB: h.DB, JWTSecret: h.JWTSecret}
	group, err := groupHandler.getGroupByPid(req.GroupPid)
	if err != nil {
		if httpErr, ok := err.(*echo.HTTPError); ok {
			return c.JSON(httpErr.Code, map[string]string{"error": httpErr.Message.(string)})
		}
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "failed to get group"})
	}

	allowed, err := groupHandler.CheckGroupPermission(user.ID, group.ID, req.Permission)
	if err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "permission check failed"})
	}

	return c.JSON(http.StatusOK, map[string]bool{"has_permission": allowed})
}

// GET /api/v0/group_permissions/get/:group_pid
// Returns the current user's permission level for a group.
func (h *GroupPermissionHandler) GetPermission(c echo.Context) error {
	user, err := auth.GetUserFromToken(c, h.DB, h.JWTSecret)
	if err != nil {
		return c.JSON(http.StatusUnauthorized, map[string]string{"error": err.Error()})
	}

	groupPid := c.Param("group_pid")

	groupHandler := GroupHandler{DB: h.DB, JWTSecret: h.JWTSecret}
	group, err := groupHandler.getGroupByPid(groupPid)
	if err != nil {
		if httpErr, ok := err.(*echo.HTTPError); ok {
			return c.JSON(httpErr.Code, map[string]string{"error": httpErr.Message.(string)})
		}
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "failed to get group"})
	}

	perm, err := groupHandler.GetUserGroupPermission(user.ID, group.ID)
	if err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "failed to get permission"})
	}

	return c.JSON(http.StatusOK, map[string]int32{"permission": perm})
}

// GET /api/v0/group_permissions/enumerate
// Returns all groups the current user belongs to with their permissions.
func (h *GroupPermissionHandler) Enumerate(c echo.Context) error {
	user, err := auth.GetUserFromToken(c, h.DB, h.JWTSecret)
	if err != nil {
		return c.JSON(http.StatusUnauthorized, map[string]string{"error": err.Error()})
	}

	var perms []models.GroupPermission
	if err := h.DB.
		Where("granted_to_id = ? AND active = ?", user.ID, true).
		Find(&perms).Error; err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "failed to get permissions"})
	}

	type GroupInfo struct {
		GroupPID    any     `json:"group_pid"`
		Name        string  `json:"name"`
		Description *string `json:"description"`
		Permission  int32   `json:"permission"`
	}

	var result []GroupInfo

	for _, perm := range perms {
		var group models.Group
		if err := h.DB.
			Where("id = ? AND active = ?", perm.GroupID, true).
			First(&group).Error; err != nil {
			continue
		}

		result = append(result, GroupInfo{
			GroupPID:    group.Pid,
			Name:        group.Name,
			Description: group.Description,
			Permission:  perm.PermissionID,
		})
	}

	return c.JSON(http.StatusOK, result)
}

// GET /api/v0/group_permissions/enumerate_users/:group_pid
// Returns all users in a group and their permission levels.
// Requires Admin or Owner permission.
func (h *GroupPermissionHandler) EnumerateUsers(c echo.Context) error {
	user, err := auth.GetUserFromToken(c, h.DB, h.JWTSecret)
	if err != nil {
		return c.JSON(http.StatusUnauthorized, map[string]string{"error": err.Error()})
	}

	groupPid := c.Param("group_pid")

	groupHandler := GroupHandler{DB: h.DB, JWTSecret: h.JWTSecret}
	group, err := groupHandler.getGroupByPid(groupPid)
	if err != nil {
		if httpErr, ok := err.(*echo.HTTPError); ok {
			return c.JSON(httpErr.Code, map[string]string{"error": httpErr.Message.(string)})
		}
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "failed to get group"})
	}

	// must be Admin or Owner
	allowed, err := groupHandler.CheckGroupPermission(user.ID, group.ID, models.PermissionAdmin)
	if err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "permission check failed"})
	}
	if !allowed {
		return c.JSON(http.StatusForbidden, map[string]string{"error": "no permission"})
	}

	var perms []models.GroupPermission
	if err := h.DB.
		Where("group_id = ? AND active = ?", group.ID, true).
		Find(&perms).Error; err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "failed to get users"})
	}

	type UserInfo struct {
		UserID     int32 `json:"user_id"`
		Permission int32 `json:"permission"`
	}

	var result []UserInfo

	for _, p := range perms {
		result = append(result, UserInfo{
			UserID:     p.GrantedToID,
			Permission: p.PermissionID,
		})
	}

	return c.JSON(http.StatusOK, result)
}

// GetUserGroupPermission returns the user's active permission for a group.
// Returns PermissionNone if no active permission exists.
func (h *GroupHandler) GetUserGroupPermission(userID int32, groupID int32) (int32, error) {
	var gp models.GroupPermission

	err := h.DB.
		Where("group_id = ? AND granted_to_id = ? AND active = ?", groupID, userID, true).
		First(&gp).Error

	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return models.PermissionNone, nil
		}
		return models.PermissionNone, err
	}

	return gp.PermissionID, nil
}

// CheckGroupPermission returns true if user's permission >= required level.
func (h *GroupHandler) CheckGroupPermission(userID int32, groupID int32, needed int32) (bool, error) {
	if needed == models.PermissionNone {
		return false, errors.New("invalid permission")
	}

	current, err := h.GetUserGroupPermission(userID, groupID)
	if err != nil {
		return false, err
	}

	return current >= needed, nil
}
