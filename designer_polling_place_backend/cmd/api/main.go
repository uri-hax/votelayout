package main

import (
	"log"
	"os"
	"strings"
	"time"
	"voting-go/internal/db"
	"voting-go/internal/handlers"

	"github.com/labstack/echo/v4"
)

func loadEnvFile(path string) {
	b, err := os.ReadFile(path)
	if err != nil {
		log.Fatal(err)
	}
	for _, line := range strings.Split(string(b), "\n") {
		line = strings.TrimSpace(line)
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		key, val, ok := strings.Cut(line, "=")
		if !ok {
			continue
		}
		os.Setenv(strings.TrimSpace(key), strings.TrimSpace(val))
	}
}

func main() {
	loadEnvFile(".env")
	jwtSecret := os.Getenv("JWT_SECRET")
	if jwtSecret == "" {
		log.Fatal("JWT_SECRET is not set")
	}
	// Refuse to start with the placeholder value from .env.example.
	if strings.HasPrefix(jwtSecret, "CHANGE_ME") {
		log.Fatal("JWT_SECRET still has the .env.example placeholder value; set a long random secret")
	}

	conn := db.Connect()

	e := echo.New()

	api := e.Group("/api/v0")

	authHandler := &handlers.AuthHandler{
		DB:            conn,
		JWTSecret:     jwtSecret,
		JWTExpiration: 7 * 24 * time.Hour,
	}

	groupHandler := &handlers.GroupHandler{
		DB:        conn,
		JWTSecret: jwtSecret,
	}

	groupPermHandler := &handlers.GroupPermissionHandler{
		DB:        conn,
		JWTSecret: jwtSecret,
	}

	mapPermsHandler := &handlers.MapPermissionHandler{
		DB:        conn,
		JWTSecret: jwtSecret,
	}

	mapHandler := &handlers.MapHandler{
		DB:        conn,
		JWTSecret: jwtSecret,
		MapPerms:  mapPermsHandler,
	}

	userPermHandler := &handlers.UserPermissionHandler{
		DB:        conn,
		JWTSecret: jwtSecret,
	}

	auth := api.Group("/auth")
	auth.POST("/register", authHandler.Register)
	auth.POST("/verify", authHandler.Verify)
	auth.POST("/login", authHandler.Login)
	auth.POST("/forgot", authHandler.Forgot)
	auth.POST("/reset", authHandler.Reset)
	auth.GET("/current", authHandler.Current)

	groups := api.Group("/groups")
	groups.GET("/list", groupHandler.ListPublicGroups)
	groups.POST("/create", groupHandler.CreateGroup)
	groups.GET("/:group_pid", groupHandler.GetGroup)
	groups.PUT("/:group_pid", groupHandler.UpdateGroup)
	groups.DELETE("/:group_pid", groupHandler.DeleteGroup)
	groups.POST("/join", groupHandler.JoinGroup)

	groupPerms := api.Group("/group_permissions")
	groupPerms.POST("/grant", groupPermHandler.GrantPermission)
	groupPerms.POST("/revoke", groupPermHandler.RevokePermission)
	groupPerms.POST("/check", groupPermHandler.CheckPermission)
	groupPerms.GET("/get/:group_pid", groupPermHandler.GetPermission)
	groupPerms.GET("/enumerate", groupPermHandler.Enumerate)
	groupPerms.GET("/enumerate_users/:group_pid", groupPermHandler.EnumerateUsers)

	maps := api.Group("/maps")
	maps.POST("/create", mapHandler.CreateMap)
	maps.GET("/:map_pid", mapHandler.GetMap)
	maps.PUT("/:map_pid", mapHandler.UpdateMap)
	maps.DELETE("/:map_pid", mapHandler.DeleteMap)

	mapPerms := api.Group("/map_permissions")
	mapPerms.POST("/grant", mapPermsHandler.GrantPermission)
	mapPerms.DELETE("/revoke", mapPermsHandler.RevokePermission)
	mapPerms.GET("/:map_pid/users", mapPermsHandler.EnumerateUsers)
	mapPerms.GET("/enumerate", mapPermsHandler.Enumerate)
	mapPerms.GET("/enumerate_maps/:group_pid", mapPermsHandler.EnumerateMaps)

	userPerms := api.Group("/user_permissions")
	userPerms.POST("/grant", userPermHandler.GrantPermission)
	userPerms.POST("/revoke", userPermHandler.RevokePermission)
	userPerms.GET("/check", userPermHandler.CheckPermission)

	database := api.Group("/database")
	database.GET("/download", userPermHandler.DownloadDatabase)

	demo := api.Group("/demo")
	demo.GET("/templates", mapHandler.ListDemoTemplates)
	demo.GET("/template/:pid", mapHandler.GetDemoTemplate)

	// LISTEN_ADDR defaults to ":8080". In production, prefer binding to
	// loopback (e.g. "127.0.0.1:8080") so only the SvelteKit server can reach it.
	listenAddr := os.Getenv("LISTEN_ADDR")
	if listenAddr == "" {
		listenAddr = ":8080"
	}
	e.Logger.Fatal(e.Start(listenAddr))
}
