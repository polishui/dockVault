package services

import (
	"context"
	"database/sql"
	"fmt"
	"time"

	"dms-backend/internal/models"
)

type AuthService struct {
	db        *sql.DB
	jwtSecret string
}

func NewAuthService(db *sql.DB, secret string) *AuthService {
	return &AuthService{db: db, jwtSecret: secret}
}

func (s *AuthService) Login(ctx context.Context, username, password string) (*models.LoginResponse, error) {
	var user models.User
	err := s.db.QueryRowContext(ctx,
		`SELECT id, username FROM users WHERE username=$1 AND password=$2`,
		username, password,
	).Scan(&user.ID, &user.Username)
	if err == sql.ErrNoRows {
		return nil, fmt.Errorf("invalid credentials")
	}
	if err != nil {
		return nil, err
	}

	// Simple token: base64(username:timestamp) — for production use JWT library
	token := fmt.Sprintf("%s:%d", user.ID, time.Now().Unix())
	return &models.LoginResponse{Token: token, Username: user.Username}, nil
}
