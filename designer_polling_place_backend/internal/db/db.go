package db

import (
	"log"
	"os"

	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
)

// Connect opens the SQLite database. The file location is taken from the
// DB_PATH environment variable and defaults to "dev.sqlite" in the working
// directory.
func Connect() *gorm.DB {
	path := os.Getenv("DB_PATH")
	if path == "" {
		path = "dev.sqlite"
	}
	db, err := gorm.Open(sqlite.Open(path), &gorm.Config{})
	if err != nil {
		log.Fatal("failed to connect database:", err)
	}
	return db
}