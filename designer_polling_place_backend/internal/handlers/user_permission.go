package handlers

import (
	"errors"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"voting-go/internal/auth"
	"voting-go/internal/models"

	"github.com/labstack/echo/v4"
	"gorm.io/gorm"
)

type UserPermissionHandler struct {
	DB        *gorm.DB
	JWTSecret string
}

// HasPermission reports whether the user has an active database_admin grant.
func (h *UserPermissionHandler) HasPermission(userID int32) (bool, error) {
	var count int64
	err := h.DB.Model(&models.UserPermission{}).
		Where("user_id = ? AND permission = ? AND active = ?", userID, models.PermissionDatabaseAdmin, true).
		Count(&count).Error
	if err != nil {
		return false, err
	}
	return count > 0, nil
}

// POST /api/v0/user_permissions/grant
// Grants database_admin to a user.
// Requires the requesting user to already have database_admin.
func (h *UserPermissionHandler) GrantPermission(c echo.Context) error {
	user, err := auth.GetUserFromToken(c, h.DB, h.JWTSecret)
	if err != nil {
		return c.JSON(http.StatusUnauthorized, map[string]string{"error": err.Error()})
	}

	var req struct {
		GrantedToID int32 `json:"granted_to_id"`
	}
	if err := c.Bind(&req); err != nil || req.GrantedToID == 0 {
		return c.JSON(http.StatusBadRequest, map[string]string{"error": "invalid request"})
	}

	allowed, err := h.HasPermission(user.ID)
	if err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "permission check failed"})
	}
	if !allowed {
		return c.JSON(http.StatusForbidden, map[string]string{"error": "no permission"})
	}

	var existing models.UserPermission
	err = h.DB.
		Where("user_id = ? AND permission = ?", req.GrantedToID, models.PermissionDatabaseAdmin).
		First(&existing).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		perm := models.UserPermission{
			UserID:      req.GrantedToID,
			Permission:  models.PermissionDatabaseAdmin,
			GrantedByID: user.ID,
			Active:      true,
		}
		if err := h.DB.Create(&perm).Error; err != nil {
			return c.JSON(http.StatusInternalServerError, map[string]string{"error": "failed to grant"})
		}
		return c.JSON(http.StatusOK, map[string]string{"message": "granted"})
	}
	if err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "failed to grant"})
	}

	if err := h.DB.Model(&existing).Updates(map[string]any{
		"active":        true,
		"granted_by_id": user.ID,
	}).Error; err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "failed to grant"})
	}

	return c.JSON(http.StatusOK, map[string]string{"message": "granted"})
}

// POST /api/v0/user_permissions/revoke
// Revokes database_admin. Sets active = false instead of deleting the row.
// Requires the requesting user to have database_admin.
func (h *UserPermissionHandler) RevokePermission(c echo.Context) error {
	user, err := auth.GetUserFromToken(c, h.DB, h.JWTSecret)
	if err != nil {
		return c.JSON(http.StatusUnauthorized, map[string]string{"error": err.Error()})
	}

	var req struct {
		RevokedFromID int32 `json:"revoked_from_id"`
	}
	if err := c.Bind(&req); err != nil || req.RevokedFromID == 0 {
		return c.JSON(http.StatusBadRequest, map[string]string{"error": "invalid request"})
	}

	allowed, err := h.HasPermission(user.ID)
	if err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "permission check failed"})
	}
	if !allowed {
		return c.JSON(http.StatusForbidden, map[string]string{"error": "no permission"})
	}

	if err := h.DB.
		Model(&models.UserPermission{}).
		Where("user_id = ? AND permission = ?", req.RevokedFromID, models.PermissionDatabaseAdmin).
		Update("active", false).Error; err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "failed to revoke"})
	}

	return c.JSON(http.StatusOK, map[string]string{"message": "revoked"})
}

// GET /api/v0/user_permissions/check
// Returns whether the current user has database_admin.
func (h *UserPermissionHandler) CheckPermission(c echo.Context) error {
	user, err := auth.GetUserFromToken(c, h.DB, h.JWTSecret)
	if err != nil {
		return c.JSON(http.StatusUnauthorized, map[string]string{"error": err.Error()})
	}

	allowed, err := h.HasPermission(user.ID)
	if err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "permission check failed"})
	}

	return c.JSON(http.StatusOK, map[string]bool{"has_permission": allowed})
}

// GET /api/v0/database/download
// Sends a consistent copy of the sqlite database.
// Requires the requesting user to have database_admin.
func (h *UserPermissionHandler) DownloadDatabase(c echo.Context) error {
	user, err := auth.GetUserFromToken(c, h.DB, h.JWTSecret)
	if err != nil {
		return c.JSON(http.StatusUnauthorized, map[string]string{"error": err.Error()})
	}

	allowed, err := h.HasPermission(user.ID)
	if err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "permission check failed"})
	}
	if !allowed {
		return c.JSON(http.StatusForbidden, map[string]string{"error": "no permission"})
	}

	f, err := os.CreateTemp("", "voting-*.sqlite")
	if err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "failed to create snapshot"})
	}
	snapshot := f.Name()
	f.Close()
	os.Remove(snapshot)

	sqlPath := strings.ReplaceAll(filepath.ToSlash(snapshot), "'", "''")
	if err := h.DB.Exec("VACUUM INTO '" + sqlPath + "'").Error; err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "failed to snapshot database"})
	}
	defer os.Remove(snapshot)

	return c.Attachment(snapshot, "dev.sqlite")
}
