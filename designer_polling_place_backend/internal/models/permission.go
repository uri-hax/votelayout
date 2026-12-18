package models

type Permission struct {
	ID int32 `gorm:"column:id;primaryKey"`

	Permission string `gorm:"column:permission;not null;unique"`
}

func (Permission) TableName() string {
	return "permissions"
}