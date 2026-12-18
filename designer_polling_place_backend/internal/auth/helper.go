package auth

import (
	"errors"
	"strings"

	"voting-go/internal/models"

	"github.com/golang-jwt/jwt/v5"
	"github.com/labstack/echo/v4"
	"gorm.io/gorm"
)

type Claims struct {
	Pid string `json:"pid"`
	jwt.RegisteredClaims
}

func GetUserFromToken(c echo.Context, db *gorm.DB, jwtSecret string) (*models.User, error) {
	authHeader := c.Request().Header.Get("Authorization")
	if authHeader == "" {
		return nil, errors.New("missing authorization header")
	}

	const prefix = "Bearer "
	if !strings.HasPrefix(authHeader, prefix) {
		return nil, errors.New("invalid authorization header")
	}

	tokenString := strings.TrimPrefix(authHeader, prefix)

	claims := &Claims{}
	token, err := jwt.ParseWithClaims(tokenString, claims, func(token *jwt.Token) (any, error) {
		return []byte(jwtSecret), nil
	})
	if err != nil || !token.Valid {
		return nil, errors.New("invalid token")
	}

	var user models.User
	if err := db.Where("pid = ?", claims.Pid).First(&user).Error; err != nil {
		return nil, errors.New("user not found")
	}

	return &user, nil
}
