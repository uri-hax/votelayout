package handlers

import (
	"errors"
	"net/http"
	"time"

	"voting-go/internal/auth"
	"voting-go/internal/models"

	"github.com/google/uuid"
	"github.com/labstack/echo/v4"
	"gorm.io/gorm"
)

type MapHandler struct {
	DB        *gorm.DB
	JWTSecret string
	MapPerms  *MapPermissionHandler
}

func mapToAPIResponse(m *models.Map) map[string]any {
	description := ""
	if m.Description != nil {
		description = *m.Description
	}

	return map[string]any{
		// Frontend-friendly keys
		"pid":            m.Pid.String(),
		"name":           m.Name,
		"description":    description,
		"representation": m.Representation,
		"notes":          m.Notes,
		"diagramscale":   m.DiagramScale,
		"diagram_scale":  m.DiagramScale,
		"precinct":       m.Precinct,
		"when":           m.When,
		"last_modified":  m.UpdatedAt,
		"updated_at":     m.UpdatedAt,

		// Existing Go/PascalCase keys kept for compatibility
		"ID":             m.ID,
		"GroupID":        m.GroupID,
		"CreatedAt":      m.CreatedAt,
		"UpdatedAt":      m.UpdatedAt,
		"Pid":            m.Pid,
		"Name":           m.Name,
		"Description":    m.Description,
		"Representation": m.Representation,
		"Active":         m.Active,
		"Notes":          m.Notes,
		"DiagramScale":   m.DiagramScale,
		"Precinct":       m.Precinct,
		"When":           m.When,
	}
}

// POST /api/v0/maps/create
// Creates a new map. Optionally associates it with a group.
func (h *MapHandler) CreateMap(c echo.Context) error {
	user, err := auth.GetUserFromToken(c, h.DB, h.JWTSecret)
	if err != nil {
		return c.JSON(http.StatusUnauthorized, map[string]string{"error": err.Error()})
	}

	var req struct {
		Name           string  `json:"name"`
		Description    *string `json:"description"`
		Representation string  `json:"representation"`
		Notes          string  `json:"notes"`
		DiagramScale   string  `json:"diagram_scale"`
		Precinct       string  `json:"precinct"`
		When           string  `json:"when"`
		GroupPid       *string `json:"group_pid"`
	}

	if err := c.Bind(&req); err != nil {
		return c.JSON(http.StatusBadRequest, map[string]string{"error": "invalid request"})
	}

	if req.Name == "" {
		return c.JSON(http.StatusBadRequest, map[string]string{"error": "name is required"})
	}

	var groupID int32 = 0

	// Optional group association
	if req.GroupPid != nil && *req.GroupPid != "" {
		groupHandler := GroupHandler{DB: h.DB, JWTSecret: h.JWTSecret}

		group, err := groupHandler.getGroupByPid(*req.GroupPid)
		if err != nil {
			if httpErr, ok := err.(*echo.HTTPError); ok {
				return c.JSON(httpErr.Code, map[string]string{"error": httpErr.Message.(string)})
			}
			return c.JSON(http.StatusInternalServerError, map[string]string{"error": "failed to get group"})
		}

		// Must have at least Read to create map in group
		allowed, err := groupHandler.CheckGroupPermission(user.ID, group.ID, models.PermissionRead)
		if err != nil {
			return c.JSON(http.StatusInternalServerError, map[string]string{"error": "permission check failed"})
		}
		if !allowed {
			return c.JSON(http.StatusForbidden, map[string]string{"error": "no permission"})
		}

		groupID = group.ID
	}

	now := time.Now()

	m := models.Map{
		GroupID:        groupID,
		Pid:            uuid.New(),
		Name:           req.Name,
		Description:    req.Description,
		Representation: req.Representation,
		Notes:          req.Notes,
		DiagramScale:   req.DiagramScale,
		Precinct:       req.Precinct,
		When:           req.When,
		Active:         true,
		CreatedAt:      now,
		UpdatedAt:      now,
	}

	if err := h.DB.Create(&m).Error; err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "failed to create map"})
	}

	mapPerm := models.MapPermission{
		MapID:        m.ID,
		PermissionID: models.PermissionOwner,
		GrantedToID:  user.ID,
		GrantedByID:  user.ID,
		Active:       true,
	}

	if err := h.DB.Create(&mapPerm).Error; err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{
			"error": "failed to create owner permission",
		})
	}

	return c.JSON(http.StatusOK, map[string]any{
		"message": "map created",
		"map_pid": m.Pid,
	})
}

// GET /api/v0/maps/:map_pid
// Returns a map if the user has at least Read permission.
func (h *MapHandler) GetMap(c echo.Context) error {
	user, err := auth.GetUserFromToken(c, h.DB, h.JWTSecret)
	if err != nil {
		return c.JSON(http.StatusUnauthorized, map[string]string{"error": err.Error()})
	}

	m, err := h.getMapByPid(c.Param("map_pid"))
	if err != nil {
		if httpErr, ok := err.(*echo.HTTPError); ok {
			return c.JSON(httpErr.Code, map[string]string{"error": httpErr.Message.(string)})
		}
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "failed to get map"})
	}

	allowed, err := h.MapPerms.CheckMapPermission(user.ID, m.ID, models.PermissionRead)
	if err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "permission check failed"})
	}
	if !allowed {
		return c.JSON(http.StatusForbidden, map[string]string{"error": "you don't have access to this resource"})
	}

	return c.JSON(http.StatusOK, mapToAPIResponse(m))
}

// PUT /api/v0/maps/:map_pid
// Updates map fields. Requires Owner permission.
func (h *MapHandler) UpdateMap(c echo.Context) error {
	user, err := auth.GetUserFromToken(c, h.DB, h.JWTSecret)
	if err != nil {
		return c.JSON(http.StatusUnauthorized, map[string]string{"error": err.Error()})
	}

	m, err := h.getMapByPid(c.Param("map_pid"))
	if err != nil {
		if httpErr, ok := err.(*echo.HTTPError); ok {
			return c.JSON(httpErr.Code, map[string]string{"error": httpErr.Message.(string)})
		}
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "failed to get map"})
	}

	allowed, err := h.MapPerms.CheckMapPermission(user.ID, m.ID, models.PermissionWrite)
	if err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "permission check failed"})
	}
	if !allowed {
		return c.JSON(http.StatusForbidden, map[string]string{"error": "you don't have access to this resource"})
	}

	var req struct {
		Name           *string `json:"name"`
		Description    *string `json:"description"`
		Representation *string `json:"representation"`
		Notes          *string `json:"notes"`
		DiagramScale   *string `json:"diagram_scale"`
		Precinct       *string `json:"precinct"`
		When           *string `json:"when"`
	}

	if err := c.Bind(&req); err != nil {
		return c.JSON(http.StatusBadRequest, map[string]string{"error": "invalid request"})
	}

	if req.Name != nil {
		m.Name = *req.Name
	}
	if req.Description != nil {
		m.Description = req.Description
	}
	if req.Representation != nil {
		m.Representation = *req.Representation
	}
	if req.Notes != nil {
		m.Notes = *req.Notes
	}
	if req.DiagramScale != nil {
		m.DiagramScale = *req.DiagramScale
	}
	if req.Precinct != nil {
		m.Precinct = *req.Precinct
	}
	if req.When != nil {
		m.When = *req.When
	}

	updates := map[string]any{
		"name":           m.Name,
		"description":    m.Description,
		"representation": m.Representation,
		"notes":          m.Notes,
		"diagram_scale":  m.DiagramScale,
		"precinct":       m.Precinct,
		"when":           m.When,
		"updated_at":     time.Now(),
	}

	if err := h.DB.Model(&models.Map{}).
		Where("id = ? AND active = ?", m.ID, true).
		Updates(updates).Error; err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{
			"error":  "failed to update map",
			"detail": err.Error(),
		})
	}

	m.UpdatedAt = updates["updated_at"].(time.Time)

	return c.JSON(http.StatusOK, mapToAPIResponse(m))
}

// DELETE /api/v0/maps/:map_pid
// Soft deletes a map by setting active = false.
// Requires Owner permission.
func (h *MapHandler) DeleteMap(c echo.Context) error {
	user, err := auth.GetUserFromToken(c, h.DB, h.JWTSecret)
	if err != nil {
		return c.JSON(http.StatusUnauthorized, map[string]string{"error": err.Error()})
	}

	m, err := h.getMapByPid(c.Param("map_pid"))
	if err != nil {
		if httpErr, ok := err.(*echo.HTTPError); ok {
			return c.JSON(httpErr.Code, map[string]string{"error": httpErr.Message.(string)})
		}
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "failed to get map"})
	}

	allowed, err := h.MapPerms.CheckMapPermission(user.ID, m.ID, models.PermissionOwner)
	if err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "permission check failed"})
	}
	if !allowed {
		return c.JSON(http.StatusForbidden, map[string]string{"error": "you don't have access to this resource"})
	}

	m.Active = false

	if err := h.DB.Model(&models.Map{}).
		Where("id = ? AND active = ?", m.ID, true).
		Updates(map[string]any{
			"active":     false,
			"updated_at": time.Now(),
		}).Error; err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "failed to delete map"})
	}

	return c.JSON(http.StatusOK, map[string]string{"message": "map deleted"})
}

// GET /api/v0/demo/templates
// Lists all maps marked as templates (public, no auth).
func (h *MapHandler) ListDemoTemplates(c echo.Context) error {
	var maps []models.Map

	if err := h.DB.
		Where("is_template = ?", true).
		Order("name ASC").
		Find(&maps).Error; err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{"error": "failed to list templates"})
	}

	type templateItem struct {
		Pid         string `json:"pid"`
		Name        string `json:"name"`
		Description string `json:"description"`
	}

	response := make([]templateItem, 0, len(maps))
	for _, m := range maps {
		description := ""
		if m.Description != nil {
			description = *m.Description
		}
		response = append(response, templateItem{
			Pid:         m.Pid.String(),
			Name:        m.Name,
			Description: description,
		})
	}

	return c.JSON(http.StatusOK, response)
}

func (h *MapHandler) GetDemoTemplate(c echo.Context) error {
	pid := c.Param("pid")

	var mapModel models.Map

	err := h.DB.
		Where("pid = ?", pid).
		Where("is_template = ?", true).
		First(&mapModel).Error

	if err != nil {
		return c.JSON(404, map[string]string{
			"error": "template not found",
		})
	}

	description := ""
	if mapModel.Description != nil {
		description = *mapModel.Description
	}

	return c.JSON(200, map[string]any{
		"name":           mapModel.Name,
		"description":    description,
		"representation": mapModel.Representation,
		"notes":          mapModel.Notes,
	})
}

//Helper Functions Below

// getMapByPid retrieves an active map by UUID.
// Returns 403 if not found or invalid to prevent enumeration.
func (h *MapHandler) getMapByPid(mapPid string) (*models.Map, error) {
	pid, err := uuid.Parse(mapPid)
	if err != nil {
		return nil, echo.NewHTTPError(http.StatusForbidden, "you don't have access to this resource")
	}

	var m models.Map
	if err := h.DB.
		Where("pid = ? AND active = ?", pid, true).
		First(&m).Error; err != nil {

		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, echo.NewHTTPError(http.StatusForbidden, "you don't have access to this resource")
		}
		return nil, echo.NewHTTPError(http.StatusInternalServerError, "failed to get map")
	}

	return &m, nil
}
