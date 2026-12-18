package models

import "time"

type MapPermission struct {
	CreatedAt time.Time `gorm:"column:created_at;type:datetime;not null;default:CURRENT_TIMESTAMP"`
	UpdatedAt time.Time `gorm:"column:updated_at;type:datetime;not null;default:CURRENT_TIMESTAMP"`

	MapID        int32 `gorm:"column:map_id;primaryKey;not null"`
	PermissionID int32 `gorm:"column:permission_id;primaryKey;not null"`
	GrantedToID  int32 `gorm:"column:granted_to_id;primaryKey;not null"`
	GrantedByID  int32 `gorm:"column:granted_by_id;primaryKey;not null"`

	Active bool `gorm:"column:active;not null;default:true"`
}

func (MapPermission) TableName() string {
	return "map_permissions"
}