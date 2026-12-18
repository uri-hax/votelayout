package models

import (
	"time"

	"github.com/google/uuid"
)

type Group struct {
	ID int32 `gorm:"column:id;primaryKey"`

	CreatedByID string `gorm:"column:created_by_id;primaryKey;not null"`

	CreatedAt time.Time `gorm:"column:created_at;type:datetime;not null;default:CURRENT_TIMESTAMP"`
	UpdatedAt time.Time `gorm:"column:updated_at;type:datetime;not null;default:CURRENT_TIMESTAMP"`

	Pid uuid.UUID `gorm:"column:pid;type:uuid;not null"`

	Name        string  `gorm:"column:name;not null"`
	Description *string `gorm:"column:description"`

	IsPublic bool `gorm:"column:is_public;not null"`

	JoinCode string `gorm:"column:join_code;not null;unique"`

	Active bool `gorm:"column:active;not null;default:true"`
}

func (Group) TableName() string {
	return "groups"
}
