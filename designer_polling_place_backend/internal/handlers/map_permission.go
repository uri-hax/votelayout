package handlers

import (
	"errors"
	"net/http"

	"voting-go/internal/auth"
	"voting-go/internal/models"

	"github.com/labstack/echo/v4"
	"gorm.io/gorm"
)

type MapPermissionHandler struct {
	DB        *gorm.DB
	JWTSecret string
}

// GET helper: returns user's permission level for a map
func (h *MapPermissionHandler) GetUserMapPermission(userID int32, mapID int32) (int32, error) {
	var perms []models.MapPermission
	err := h.DB.
		Where("map_id = ? AND granted_to_id = ? AND active = ?", mapID, userID, true).
		Find(&perms).Error
	if err != nil {
		return models.PermissionNone, err
	}
	if len(perms) == 0 {
		return models.PermissionNone, nil
	}

	highest := models.PermissionNone
	for _, p := range perms {
		if p.PermissionID > highest {
			highest = p.PermissionID
		}
	}

	return highest, nil
}

// CHECK helper: verifies user has required permission level
func (h *MapPermissionHandler) CheckMapPermission(userID int32, mapID int32, needed int32) (bool, error) {
	if needed == models.PermissionNone {
		return false, errors.New("invalid permission")
	}

	current, err := h.GetUserMapPermission(userID, mapID)
	if err != nil {
		return false, err
	}

	return current >= needed, nil
}

// POST /api/v0/map_permissions/grant
// Grants or updates permission for a user on a map
// POST /api/v0/map_permissions/grant
// Grants or updates permission for a user on a map
func (h *MapPermissionHandler) GrantPermission(c echo.Context) error {
	user, err := auth.GetUserFromToken(c, h.DB, h.JWTSecret)
	if err != nil {
		return c.JSON(http.StatusUnauthorized, map[string]string{"error": err.Error()})
	}

	var req struct {
		GrantedToEmail string `json:"granted_to_email"`
		MapPid         string `json:"map_pid"`
		Permission     int32  `json:"permission"`
	}

	if err := c.Bind(&req); err != nil {
		return c.JSON(http.StatusBadRequest, map[string]string{"error": "invalid request"})
	}

	var target models.User
	if err := h.DB.Where("email = ?", req.GrantedToEmail).First(&target).Error; err != nil {
		return c.JSON(http.StatusNotFound, map[string]string{"error": "user not found"})
	}

	var m models.Map
	if err := h.DB.Where("pid = ? AND active = ?", req.MapPid, true).First(&m).Error; err != nil {
		return c.JSON(http.StatusNotFound, map[string]string{"error": "map not found"})
	}

	allowed, err := h.CheckMapPermission(user.ID, m.ID, models.PermissionOwner)
	if err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "permission check failed"})
	}
	if !allowed {
		return c.JSON(http.StatusForbidden, map[string]string{"error": "insufficient permissions"})
	}

	// prevent privilege escalation
	current, err := h.GetUserMapPermission(user.ID, m.ID)
	if err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "permission check failed"})
	}
	if req.Permission > current {
		return c.JSON(http.StatusForbidden, map[string]string{"error": "cannot grant higher permission than your own"})
	}

	var existing models.MapPermission
	err = h.DB.
		Where("map_id = ? AND granted_to_id = ?", m.ID, target.ID).
		First(&existing).Error

	if err == nil {
		existing.PermissionID = req.Permission
		existing.Active = true
		existing.GrantedByID = user.ID

		if err := h.DB.Save(&existing).Error; err != nil {
			return c.JSON(http.StatusInternalServerError, map[string]string{"error": "failed to update permission"})
		}

		return c.JSON(http.StatusOK, map[string]string{"message": "permission updated"})
	}

	if !errors.Is(err, gorm.ErrRecordNotFound) {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "db error"})
	}

	newPerm := models.MapPermission{
		MapID:        m.ID,
		PermissionID: req.Permission,
		GrantedToID:  target.ID,
		GrantedByID:  user.ID,
		Active:       true,
	}

	if err := h.DB.Create(&newPerm).Error; err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "failed to grant permission"})
	}

	return c.JSON(http.StatusOK, map[string]string{"message": "permission granted"})
}

// DELETE /api/v0/map_permissions/revoke
// Revokes permission from a user for a map
func (h *MapPermissionHandler) RevokePermission(c echo.Context) error {
	user, err := auth.GetUserFromToken(c, h.DB, h.JWTSecret)
	if err != nil {
		return c.JSON(http.StatusUnauthorized, map[string]string{"error": err.Error()})
	}

	var req struct {
		RevokedFromEmail string `json:"revoked_from_email"`
		MapPid           string `json:"map_pid"`
	}

	if err := c.Bind(&req); err != nil {
		return c.JSON(http.StatusBadRequest, map[string]string{"error": "invalid request"})
	}

	var target models.User
	if err := h.DB.Where("email = ?", req.RevokedFromEmail).First(&target).Error; err != nil {
		return c.JSON(http.StatusNotFound, map[string]string{"error": "user not found"})
	}

	var m models.Map
	if err := h.DB.Where("pid = ? AND active = ?", req.MapPid, true).First(&m).Error; err != nil {
		return c.JSON(http.StatusNotFound, map[string]string{"error": "map not found"})
	}

	allowed, err := h.CheckMapPermission(user.ID, m.ID, models.PermissionOwner)
	if err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "permission check failed"})
	}
	if !allowed {
		return c.JSON(http.StatusForbidden, map[string]string{"error": "insufficient permissions"})
	}

	var perm models.MapPermission
	err = h.DB.
		Where("map_id = ? AND granted_to_id = ? AND active = ?", m.ID, target.ID, true).
		First(&perm).Error

	if errors.Is(err, gorm.ErrRecordNotFound) {
		return c.JSON(http.StatusOK, map[string]string{"message": "no permission to revoke"})
	}
	if err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "db error"})
	}

	if perm.GrantedToID == user.ID {
		return c.JSON(http.StatusForbidden, map[string]string{"error": "cannot revoke your own permission"})
	}

	perm.Active = false

	if err := h.DB.Save(&perm).Error; err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "failed to revoke permission"})
	}

	return c.JSON(http.StatusOK, map[string]string{"message": "permission revoked"})
}

// GET /api/v0/map_permissions/:map_pid/users
// Returns all users with permissions for a map
func (h *MapPermissionHandler) EnumerateUsers(c echo.Context) error {
	user, err := auth.GetUserFromToken(c, h.DB, h.JWTSecret)
	if err != nil {
		return c.JSON(http.StatusUnauthorized, map[string]string{"error": err.Error()})
	}

	mapPid := c.Param("map_pid")

	var m models.Map
	if err := h.DB.Where("pid = ? AND active = ?", mapPid, true).First(&m).Error; err != nil {
		return c.JSON(http.StatusBadRequest, map[string]string{"error": "invalid map"})
	}

	allowed, err := h.CheckMapPermission(user.ID, m.ID, models.PermissionRead)
	if err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "permission check failed"})
	}
	if !allowed {
		return c.JSON(http.StatusBadRequest, map[string]string{"error": "invalid map"})
	}

	var perms []models.MapPermission
	if err := h.DB.Where("map_id = ? AND active = ?", m.ID, true).Find(&perms).Error; err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "db error"})
	}

	type result struct {
		UserID     int32  `json:"user_id"`
		Email      string `json:"email"`
		Permission int32  `json:"permission"`
	}

	var response []result

	for _, p := range perms {
		var u models.User
		if err := h.DB.Select("id, email").Where("id = ?", p.GrantedToID).First(&u).Error; err != nil {
			continue
		}

		response = append(response, result{
			UserID:     u.ID,
			Email:      u.Email,
			Permission: p.PermissionID,
		})
	}

	return c.JSON(http.StatusOK, response)
}

// GET /api/v0/map_permissions/enumerate
// Returns all maps the user has access to
func (h *MapPermissionHandler) Enumerate(c echo.Context) error {
	user, err := auth.GetUserFromToken(c, h.DB, h.JWTSecret)
	if err != nil {
		return c.JSON(http.StatusUnauthorized, map[string]string{"error": err.Error()})
	}

	var perms []models.MapPermission
	if err := h.DB.
		Where("granted_to_id = ? AND active = ?", user.ID, true).
		Find(&perms).Error; err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "db error"})
	}

	type result struct {
		MapPid     string `json:"map_pid"`
		Permission int32  `json:"permission"`
	}

	// Deduplicate by map_pid and keep the highest permission in case
	// historical duplicate rows exist for the same (user, map).
	byMap := make(map[string]int32)

	for _, p := range perms {
		var m models.Map
		if err := h.DB.Select("pid").Where("id = ? AND active = ?", p.MapID, true).First(&m).Error; err != nil {
			continue
		}

		mapPid := m.Pid.String()
		current, exists := byMap[mapPid]
		if !exists || p.PermissionID > current {
			byMap[mapPid] = p.PermissionID
		}
	}

	response := make([]result, 0, len(byMap))
	for mapPid, permission := range byMap {
		response = append(response, result{
			MapPid:     mapPid,
			Permission: permission,
		})
	}

	return c.JSON(http.StatusOK, response)
}

// GET /api/v0/map_permissions/enumerate_maps/:group_pid
// Returns all maps in a group the user can access
func (h *MapPermissionHandler) EnumerateMaps(c echo.Context) error {
	user, err := auth.GetUserFromToken(c, h.DB, h.JWTSecret)
	if err != nil {
		return c.JSON(http.StatusUnauthorized, map[string]string{"error": err.Error()})
	}

	groupPid := c.Param("group_pid")

	var g models.Group
	if err := h.DB.Where("pid = ? AND active = ?", groupPid, true).First(&g).Error; err != nil {
		return c.JSON(http.StatusBadRequest, map[string]string{"error": "invalid group"})
	}

	// check group permission
	groupHandler := GroupHandler{DB: h.DB, JWTSecret: h.JWTSecret}
	allowed, err := groupHandler.CheckGroupPermission(user.ID, g.ID, models.PermissionRead)
	if err != nil || !allowed {
		return c.JSON(http.StatusBadRequest, map[string]string{"error": "invalid group"})
	}

	var maps []models.Map
	if err := h.DB.
		Where("group_id = ? AND active = ?", g.ID, true).
		Find(&maps).Error; err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "db error"})
	}

	var response []string
	for _, m := range maps {
		allowed, _ := h.CheckMapPermission(user.ID, m.ID, models.PermissionRead)
		if allowed {
			response = append(response, m.Pid.String())
		}
	}

	return c.JSON(http.StatusOK, response)
}
