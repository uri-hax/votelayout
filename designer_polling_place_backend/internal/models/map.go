package models

import (
	"time"

	"github.com/google/uuid"
)

type Map struct {
	ID      int32 `gorm:"column:id;primaryKey"`
	GroupID int32 `gorm:"column:group_id;primaryKey"`

	CreatedAt time.Time `gorm:"column:created_at;type:datetime;not null;default:CURRENT_TIMESTAMP"`
	UpdatedAt time.Time `gorm:"column:updated_at;type:datetime;not null;default:CURRENT_TIMESTAMP"`

	Pid uuid.UUID `gorm:"column:pid;type:uuid;not null;unique"`

	Name        string  `gorm:"column:name;not null"`
	Description *string `gorm:"column:description"`

	Representation string `gorm:"column:representation;not null;default:''"`

	Active     bool `gorm:"column:active;not null;default:true"`
	IsTemplate bool `gorm:"column:is_template;not null;default:false"`

	Notes        string `gorm:"column:notes;not null;default:''"`
	DiagramScale string `gorm:"column:diagram_scale;not null;default:''"`
	Precinct     string `gorm:"column:precinct;not null;default:''"`
	When         string `gorm:"column:when;not null;default:''"`
}

func (Map) TableName() string {
	return "maps"
}
