package models

import "time"

type InteractionEvent struct {
	ID uint `gorm:"primaryKey" json:"id"`

	Version string `gorm:"default:'1.0';not null" json:"version"`

	SessionID *string `gorm:"column:session_id;index" json:"session_id,omitempty"`

	UserID string `gorm:"column:user_id;index;not null" json:"user_id"`

	EventType string `gorm:"column:event_type;index;not null" json:"event_type"`

	Metadata string `gorm:"type:TEXT;not null" json:"metadata"`

	CreatedAt time.Time `gorm:"column:created_at;type:datetime;autoCreateTime" json:"created_at"`
}

func (InteractionEvent) TableName() string {
	return "interaction_events"
}
