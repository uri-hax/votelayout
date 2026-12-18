package models

import (
	"time"

	"github.com/google/uuid"
)

type User struct {
	ID int32 `gorm:"column:id;primaryKey"`

	CreatedAt time.Time `gorm:"column:created_at;type:datetime;not null;default:CURRENT_TIMESTAMP"`
	UpdatedAt time.Time `gorm:"column:updated_at;type:datetime;not null;default:CURRENT_TIMESTAMP"`

	Pid uuid.UUID `gorm:"column:pid;not null"`

	Email    string `gorm:"column:email;unique;not null"`
	Password string `gorm:"column:password;not null"`
	ApiKey   string `gorm:"column:api_key;unique;not null"`
	Username string `gorm:"column:username;unique;not null"`

	ResetToken *string `gorm:"column:reset_token"`

	ResetSentAt *time.Time `gorm:"column:reset_sent_at;type:datetime"`

	EmailVerificationToken *string `gorm:"column:email_verification_token"`

	EmailVerificationSentAt *time.Time `gorm:"column:email_verification_sent_at;type:datetime"`

	EmailVerifiedAt *time.Time `gorm:"column:email_verified_at;type:datetime"`
}

func (User) TableName() string { return "users" }
