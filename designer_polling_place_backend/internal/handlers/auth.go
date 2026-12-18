package handlers

import (
	"crypto/rand"
	"encoding/hex"
	"net/http"
	"strings"
	"time"

	"voting-go/internal/auth"
	"voting-go/internal/models"

	"github.com/alexedwards/argon2id"
	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
	"github.com/labstack/echo/v4"
	"gorm.io/gorm"
)

type AuthHandler struct {
	DB            *gorm.DB
	JWTSecret     string
	JWTExpiration time.Duration
}

type LoginRequest struct {
	Credential string `json:"credential"`
	Password   string `json:"password"`
}

type LoginResponse struct {
	Token string      `json:"token"`
	User  CurrentUser `json:"user"`
}

type CurrentUser struct {
	ID       int32     `json:"id"`
	Pid      uuid.UUID `json:"pid"`
	Email    string    `json:"email"`
	Username string    `json:"username"`
}

type CurrentResponse struct {
	User CurrentUser `json:"user"`
}

type AuthClaims struct {
	Pid string `json:"pid"`
	jwt.RegisteredClaims
}

type ResetRequest struct {
	Token    string `json:"token"`
	Password string `json:"password"`
}

type ForgotRequest struct {
	Email string `json:"email"`
}

type RegisterRequest struct {
	Email    string `json:"email"`
	Username string `json:"username"`
	Password string `json:"password"`
}

type VerifyRequest struct {
	Token string `json:"token"`
}

// POST /api/v0/auth/register
// Registers a new user with an Argon2id password hash.
// Generates a verification token; email sending is handled later.
func (h *AuthHandler) Register(c echo.Context) error {
	var req RegisterRequest

	if err := c.Bind(&req); err != nil {
		return c.JSON(http.StatusBadRequest, map[string]string{
			"error": "invalid request",
		})
	}

	if req.Email == "" || req.Username == "" || req.Password == "" {
		return c.JSON(http.StatusBadRequest, map[string]string{
			"error": "email, username, and password are required",
		})
	}

	hash, err := argon2id.CreateHash(
		req.Password,
		argon2id.DefaultParams,
	)
	if err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{
			"error": "failed to hash password",
		})
	}

	now := time.Now()
	verificationToken := randomToken(32)

	user := models.User{
		Pid:                     uuid.New(),
		Email:                   req.Email,
		Username:                req.Username,
		Password:                hash,
		ApiKey:                  randomToken(32),
		EmailVerificationToken:  &verificationToken,
		EmailVerificationSentAt: &now,
		CreatedAt:               now,
		UpdatedAt:               now,
	}

	if err := h.DB.Create(&user).Error; err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{
			"error": err.Error(),
		})
	}

	return c.JSON(http.StatusOK, map[string]any{
		"message": "user created",
		"user_id": user.ID,
	})
}

// POST /api/v0/auth/login
// Authenticates a user via email or username using Argon2id.
// Does not modify existing password hashes.
func (h *AuthHandler) Login(c echo.Context) error {
	var req LoginRequest

	if err := c.Bind(&req); err != nil {
		return c.JSON(http.StatusBadRequest, map[string]string{
			"error": "invalid request",
		})
	}

	req.Credential = strings.TrimSpace(req.Credential)

	// Preserve the password exactly as entered.
	if req.Credential == "" || req.Password == "" {
		return c.JSON(http.StatusBadRequest, map[string]string{
			"error": "credential and password are required",
		})
	}

	var user models.User

	credentialLower := strings.ToLower(req.Credential)

	// Email first (case-insensitive).
	err := h.DB.Where(
		"LOWER(email) = ?",
		credentialLower,
	).First(&user).Error

	if err != nil {
		// Then username (case-insensitive).
		err = h.DB.Where(
			"LOWER(username) = ?",
			credentialLower,
		).First(&user).Error

		if err != nil {
			return c.JSON(http.StatusUnauthorized, map[string]string{
				"error": "unauthorized",
			})
		}
	}

	match, err := argon2id.ComparePasswordAndHash(
		req.Password,
		user.Password,
	)
	if err != nil || !match {
		return c.JSON(http.StatusUnauthorized, map[string]string{
			"error": "unauthorized",
		})
	}

	token, err := h.generateJWT(user)
	if err != nil {
		return c.JSON(http.StatusUnauthorized, map[string]string{
			"error": "unauthorized",
		})
	}

	return c.JSON(http.StatusOK, LoginResponse{
		Token: token,
		User: CurrentUser{
			ID:       user.ID,
			Pid:      user.Pid,
			Email:    user.Email,
			Username: user.Username,
		},
	})
}

// GET /api/v0/auth/current
// Returns the currently authenticated user from JWT.
func (h *AuthHandler) Current(c echo.Context) error {
	user, err := auth.GetUserFromToken(c, h.DB, h.JWTSecret)
	if err != nil {
		return c.JSON(http.StatusUnauthorized, map[string]string{
			"error": err.Error(),
		})
	}

	return c.JSON(http.StatusOK, CurrentResponse{
		User: CurrentUser{
			ID:       user.ID,
			Pid:      user.Pid,
			Email:    user.Email,
			Username: user.Username,
		},
	})
}

// POST /api/v0/auth/verify
// Verifies a user's email using a verification token.
// Safe to call multiple times.
func (h *AuthHandler) Verify(c echo.Context) error {
	var req VerifyRequest

	if err := c.Bind(&req); err != nil {
		return c.JSON(http.StatusBadRequest, map[string]string{
			"error": "invalid request",
		})
	}

	var user models.User

	if err := h.DB.Where(
		"email_verification_token = ?",
		req.Token,
	).First(&user).Error; err != nil {
		return c.JSON(http.StatusNotFound, map[string]string{
			"error": "verification token not found",
		})
	}

	if user.EmailVerifiedAt != nil {
		return c.JSON(http.StatusOK, map[string]string{
			"message": "user already verified",
		})
	}

	now := time.Now()
	user.EmailVerifiedAt = &now
	user.UpdatedAt = now

	if err := h.DB.Save(&user).Error; err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{
			"error": "failed to verify user",
		})
	}

	return c.JSON(http.StatusOK, map[string]string{
		"message": "user verified",
	})
}

// POST /api/v0/auth/reset
// Resets a user's password using a reset token.
// New password hashes use Argon2id.
func (h *AuthHandler) Reset(c echo.Context) error {
	var req ResetRequest

	if err := c.Bind(&req); err != nil {
		return c.JSON(http.StatusBadRequest, map[string]string{
			"error": "invalid request",
		})
	}

	if req.Token == "" || req.Password == "" {
		return c.JSON(http.StatusBadRequest, map[string]string{
			"error": "token and password are required",
		})
	}

	var user models.User

	err := h.DB.Where(
		"reset_token = ?",
		req.Token,
	).First(&user).Error

	if err != nil {
		// Do not reveal whether the token exists.
		return c.JSON(http.StatusOK, map[string]any{})
	}

	hash, err := argon2id.CreateHash(
		req.Password,
		argon2id.DefaultParams,
	)
	if err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{
			"error": "failed to hash password",
		})
	}

	now := time.Now()

	user.Password = hash
	user.ResetToken = nil
	user.ResetSentAt = nil
	user.UpdatedAt = now

	if err := h.DB.Save(&user).Error; err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{
			"error": "failed to reset password",
		})
	}

	return c.JSON(http.StatusOK, map[string]any{})
}

// POST /api/v0/auth/forgot
// Generates a password reset token for a user.
// Does not reveal whether the email exists.
func (h *AuthHandler) Forgot(c echo.Context) error {
	var req ForgotRequest

	if err := c.Bind(&req); err != nil {
		return c.JSON(http.StatusBadRequest, map[string]string{
			"error": "invalid request",
		})
	}

	if req.Email == "" {
		return c.JSON(http.StatusBadRequest, map[string]string{
			"error": "email is required",
		})
	}

	var user models.User

	err := h.DB.Where(
		"email = ?",
		req.Email,
	).First(&user).Error

	if err != nil {
		// Do not reveal whether the email exists.
		return c.JSON(http.StatusOK, map[string]any{})
	}

	token := randomToken(32)
	now := time.Now()

	user.ResetToken = &token
	user.ResetSentAt = &now
	user.UpdatedAt = now

	if err := h.DB.Save(&user).Error; err != nil {
		return c.JSON(http.StatusInternalServerError, map[string]string{
			"error": "failed to create reset token",
		})
	}

	// SEND RESET TOKEN EMAIL HERE (later).

	return c.JSON(http.StatusOK, map[string]any{})
}

// generateJWT creates a signed JWT for a user with expiration.
func (h *AuthHandler) generateJWT(user models.User) (string, error) {
	now := time.Now()

	claims := AuthClaims{
		Pid: user.Pid.String(),
		RegisteredClaims: jwt.RegisteredClaims{
			Subject:  user.Pid.String(),
			IssuedAt: jwt.NewNumericDate(now),
			ExpiresAt: jwt.NewNumericDate(
				now.Add(h.JWTExpiration),
			),
		},
	}

	token := jwt.NewWithClaims(
		jwt.SigningMethodHS256,
		claims,
	)

	return token.SignedString([]byte(h.JWTSecret))
}

// randomToken generates a secure random hex string of length 2n.
func randomToken(n int) string {
	b := make([]byte, n)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}