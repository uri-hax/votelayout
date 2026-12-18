package models

import "time"

type GroupPermission struct {
	CreatedAt time.Time `gorm:"column:created_at;type:datetime;not null;default:CURRENT_TIMESTAMP"`
	UpdatedAt time.Time `gorm:"column:updated_at;type:datetime;not null;default:CURRENT_TIMESTAMP"`

	GroupID      int32 `gorm:"column:group_id;primaryKey;not null"`
	PermissionID int32 `gorm:"column:permission_id;primaryKey;not null"`
	GrantedToID  int32 `gorm:"column:granted_to_id;primaryKey;not null"`
	GrantedByID  int32 `gorm:"column:granted_by_id;primaryKey;not null"`

	Active bool `gorm:"column:active;not null;default:true"`
}

const (
	PermissionNone  int32 = 0
	PermissionRead  int32 = 1
	PermissionWrite int32 = 2
	PermissionAdmin int32 = 3
	PermissionOwner int32 = 4
)

func (GroupPermission) TableName() string { return "group_permissions" }
