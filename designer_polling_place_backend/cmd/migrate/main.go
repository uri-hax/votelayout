package main

import (
	"fmt"
	"log"

	"voting-go/internal/db"
	"voting-go/internal/models"
)

func main() {
	conn := db.Connect()
	err := conn.AutoMigrate(
		&models.User{},
		&models.Group{},
		&models.Map{},
		&models.Permission{},
		&models.GroupPermission{},
		&models.MapPermission{},
		&models.UserPermission{},
		&models.InteractionEvent{},
	)
	if err != nil {
		log.Fatal("AutoMigrate failed:", err)
	}

	fmt.Println("AutoMigrate complete")
}
