package models

import "time"

const PermissionDatabaseAdmin = "database_admin"

type UserPermission struct {
	CreatedAt time.Time `gorm:"column:created_at;type:datetime;not null;default:CURRENT_TIMESTAMP"`
	UpdatedAt time.Time `gorm:"column:updated_at;type:datetime;not null;default:CURRENT_TIMESTAMP"`

	UserID      int32  `gorm:"column:user_id;primaryKey;not null"`
	Permission  string `gorm:"column:permission;primaryKey;not null"`
	GrantedByID int32  `gorm:"column:granted_by_id;not null"`

	Active bool `gorm:"column:active;not null;default:true"`
}

func (UserPermission) TableName() string { return "user_permissions" }
