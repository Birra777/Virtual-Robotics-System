package main

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"log"
	"time"

	"github.com/go-redis/redis/v8"
	_ "github.com/lib/pq"
	"golang.org/x/net/context"
)

// Data Models
type User struct {
	ID        string    `json:"id"`
	Username  string    `json:"username"`
	Email     string    `json:"email"`
	Password  string    `json:"password"`
	Role      string    `json:"role"`
	Active    bool      `json:"active"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

type Project struct {
	ID          string    `json:"id"`
	UserID      string    `json:"user_id"`
	Name        string    `json:"name"`
	Description string    `json:"description"`
	Data        string    `json:"data"` // JSONB stored as string
	Public      bool      `json:"public"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

type SimulationSession struct {
	ID           string    `json:"id"`
	UserID       string    `json:"user_id"`
	ProjectID    string    `json:"project_id"`
	Status       string    `json:"status"`
	StartTime    time.Time `json:"start_time"`
	LastActivity time.Time `json:"last_activity"`
	Data         string    `json:"data"` // Additional session data as JSON
}

// UserService handles user-related database operations
type UserService struct {
	db *sql.DB
}

func NewUserService(databaseURL string) *UserService {
	db, err := sql.Open("postgres", databaseURL)
	if err != nil {
		log.Fatalf("Failed to connect to database: %v", err)
	}

	if err := db.Ping(); err != nil {
		log.Fatalf("Failed to ping database: %v", err)
	}

	service := &UserService{db: db}
	service.createTables()
	return service
}

func (s *UserService) createTables() {
	query := `
	CREATE TABLE IF NOT EXISTS users (
		id VARCHAR(255) PRIMARY KEY,
		username VARCHAR(255) UNIQUE NOT NULL,
		email VARCHAR(255) UNIQUE NOT NULL,
		password_hash VARCHAR(255) NOT NULL,
		role VARCHAR(50) DEFAULT 'student',
		active BOOLEAN DEFAULT true,
		created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
		updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
	);

	CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
	CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
	CREATE INDEX IF NOT EXISTS idx_users_active ON users(active);
	`

	if _, err := s.db.Exec(query); err != nil {
		log.Fatalf("Failed to create users table: %v", err)
	}
}

func (s *UserService) CreateUser(user *User) error {
	query := `
	INSERT INTO users (id, username, email, password_hash, role, active, created_at, updated_at)
	VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
	`

	now := time.Now()
	user.CreatedAt = now
	user.UpdatedAt = now

	_, err := s.db.Exec(query, user.ID, user.Username, user.Email, user.Password,
		user.Role, user.Active, user.CreatedAt, user.UpdatedAt)
	return err
}

func (s *UserService) GetUserByID(id string) (*User, error) {
	query := `
	SELECT id, username, email, password_hash, role, active, created_at, updated_at
	FROM users WHERE id = $1 AND active = true
	`

	user := &User{}
	err := s.db.QueryRow(query, id).Scan(
		&user.ID, &user.Username, &user.Email, &user.Password,
		&user.Role, &user.Active, &user.CreatedAt, &user.UpdatedAt,
	)

	if err == sql.ErrNoRows {
		return nil, nil
	}
	return user, err
}

func (s *UserService) GetUserByUsernameOrEmail(usernameOrEmail string) (*User, error) {
	query := `
	SELECT id, username, email, password_hash, role, active, created_at, updated_at
	FROM users WHERE (username = $1 OR email = $1) AND active = true
	`

	user := &User{}
	err := s.db.QueryRow(query, usernameOrEmail).Scan(
		&user.ID, &user.Username, &user.Email, &user.Password,
		&user.Role, &user.Active, &user.CreatedAt, &user.UpdatedAt,
	)

	if err == sql.ErrNoRows {
		return nil, nil
	}
	return user, err
}

func (s *UserService) UserExists(username, email string) (bool, error) {
	query := `SELECT COUNT(*) FROM users WHERE username = $1 OR email = $2`

	var count int
	err := s.db.QueryRow(query, username, email).Scan(&count)
	return count > 0, err
}

func (s *UserService) UpdateUser(user *User) error {
	query := `
	UPDATE users SET username = $2, email = $3, password_hash = $4, role = $5,
	active = $6, updated_at = $7 WHERE id = $1
	`

	user.UpdatedAt = time.Now()
	_, err := s.db.Exec(query, user.ID, user.Username, user.Email, user.Password,
		user.Role, user.Active, user.UpdatedAt)
	return err
}

func (s *UserService) DeleteUser(id string) error {
	// Soft delete
	query := `UPDATE users SET active = false, updated_at = $2 WHERE id = $1`
	_, err := s.db.Exec(query, id, time.Now())
	return err
}

func (s *UserService) Close() {
	if s.db != nil {
		s.db.Close()
	}
}

// ProjectService handles project-related database operations
type ProjectService struct {
	db *sql.DB
}

func NewProjectService(databaseURL string) *ProjectService {
	db, err := sql.Open("postgres", databaseURL)
	if err != nil {
		log.Fatalf("Failed to connect to database: %v", err)
	}

	if err := db.Ping(); err != nil {
		log.Fatalf("Failed to ping database: %v", err)
	}

	service := &ProjectService{db: db}
	service.createTables()
	return service
}

func (s *ProjectService) createTables() {
	query := `
	CREATE TABLE IF NOT EXISTS projects (
		id VARCHAR(255) PRIMARY KEY,
		user_id VARCHAR(255) NOT NULL,
		name VARCHAR(255) NOT NULL,
		description TEXT,
		data JSONB NOT NULL,
		public BOOLEAN DEFAULT false,
		created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
		updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
		FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
	);

	CREATE INDEX IF NOT EXISTS idx_projects_user_id ON projects(user_id);
	CREATE INDEX IF NOT EXISTS idx_projects_public ON projects(public);
	CREATE INDEX IF NOT EXISTS idx_projects_created_at ON projects(created_at);
	`

	if _, err := s.db.Exec(query); err != nil {
		log.Fatalf("Failed to create projects table: %v", err)
	}
}

func (s *ProjectService) CreateProject(project *Project) error {
	query := `
	INSERT INTO projects (id, user_id, name, description, data, public, created_at, updated_at)
	VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
	`

	now := time.Now()
	project.CreatedAt = now
	project.UpdatedAt = now

	_, err := s.db.Exec(query, project.ID, project.UserID, project.Name,
		project.Description, project.Data, project.Public, project.CreatedAt, project.UpdatedAt)
	return err
}

func (s *ProjectService) GetProject(id, userID string) (*Project, error) {
	query := `
	SELECT id, user_id, name, description, data, public, created_at, updated_at
	FROM projects WHERE id = $1 AND (user_id = $2 OR public = true)
	`

	project := &Project{}
	err := s.db.QueryRow(query, id, userID).Scan(
		&project.ID, &project.UserID, &project.Name, &project.Description,
		&project.Data, &project.Public, &project.CreatedAt, &project.UpdatedAt,
	)

	if err == sql.ErrNoRows {
		return nil, fmt.Errorf("project not found")
	}
	return project, err
}

func (s *ProjectService) GetProjectsByUserID(userID string) ([]*Project, error) {
	query := `
	SELECT id, user_id, name, description, data, public, created_at, updated_at
	FROM projects WHERE user_id = $1 ORDER BY updated_at DESC
	`

	rows, err := s.db.Query(query, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var projects []*Project
	for rows.Next() {
		project := &Project{}
		err := rows.Scan(
			&project.ID, &project.UserID, &project.Name, &project.Description,
			&project.Data, &project.Public, &project.CreatedAt, &project.UpdatedAt,
		)
		if err != nil {
			return nil, err
		}
		projects = append(projects, project)
	}

	return projects, rows.Err()
}

func (s *ProjectService) UpdateProject(project *Project) error {
	query := `
	UPDATE projects SET name = $2, description = $3, data = $4, public = $5, updated_at = $6
	WHERE id = $1
	`

	project.UpdatedAt = time.Now()
	_, err := s.db.Exec(query, project.ID, project.Name, project.Description,
		project.Data, project.Public, project.UpdatedAt)
	return err
}

func (s *ProjectService) DeleteProject(id, userID string) error {
	query := `DELETE FROM projects WHERE id = $1 AND user_id = $2`
	result, err := s.db.Exec(query, id, userID)
	if err != nil {
		return err
	}

	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return err
	}

	if rowsAffected == 0 {
		return fmt.Errorf("project not found or access denied")
	}

	return nil
}

func (s *ProjectService) GetPublicProjects(limit, offset int) ([]*Project, error) {
	query := `
	SELECT id, user_id, name, description, data, public, created_at, updated_at
	FROM projects WHERE public = true ORDER BY created_at DESC LIMIT $1 OFFSET $2
	`

	rows, err := s.db.Query(query, limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var projects []*Project
	for rows.Next() {
		project := &Project{}
		err := rows.Scan(
			&project.ID, &project.UserID, &project.Name, &project.Description,
			&project.Data, &project.Public, &project.CreatedAt, &project.UpdatedAt,
		)
		if err != nil {
			return nil, err
		}
		projects = append(projects, project)
	}

	return projects, rows.Err()
}

func (s *ProjectService) Close() {
	if s.db != nil {
		s.db.Close()
	}
}

// SessionService handles simulation session management using Redis
type SessionService struct {
	client *redis.Client
}

func NewSessionService(redisURL string) *SessionService {
	opt, err := redis.ParseURL(redisURL)
	if err != nil {
		log.Fatalf("Failed to parse Redis URL: %v", err)
	}

	client := redis.NewClient(opt)

	// Test connection
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if err := client.Ping(ctx).Err(); err != nil {
		log.Fatalf("Failed to connect to Redis: %v", err)
	}

	return &SessionService{client: client}
}

func (s *SessionService) StoreSession(session *SimulationSession) error {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	data, err := json.Marshal(session)
	if err != nil {
		return err
	}

	key := fmt.Sprintf("session:%s", session.ID)
	return s.client.Set(ctx, key, data, 24*time.Hour).Err()
}

func (s *SessionService) GetSession(sessionID string) (*SimulationSession, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	key := fmt.Sprintf("session:%s", sessionID)
	data, err := s.client.Get(ctx, key).Result()
	if err != nil {
		return nil, err
	}

	var session SimulationSession
	err = json.Unmarshal([]byte(data), &session)
	return &session, err
}

func (s *SessionService) DeleteSession(sessionID string) error {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	key := fmt.Sprintf("session:%s", sessionID)
	return s.client.Del(ctx, key).Err()
}

func (s *SessionService) GetUserSessions(userID string) ([]*SimulationSession, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	pattern := "session:*"
	keys, err := s.client.Keys(ctx, pattern).Result()
	if err != nil {
		return nil, err
	}

	var sessions []*SimulationSession
	for _, key := range keys {
		data, err := s.client.Get(ctx, key).Result()
		if err != nil {
			continue
		}

		var session SimulationSession
		if err := json.Unmarshal([]byte(data), &session); err != nil {
			continue
		}

		if session.UserID == userID {
			sessions = append(sessions, &session)
		}
	}

	return sessions, nil
}

func (s *SessionService) UpdateSessionActivity(sessionID string) error {
	session, err := s.GetSession(sessionID)
	if err != nil {
		return err
	}

	session.LastActivity = time.Now()
	return s.StoreSession(session)
}

func (s *SessionService) CleanupExpiredSessions() error {
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	pattern := "session:*"
	keys, err := s.client.Keys(ctx, pattern).Result()
	if err != nil {
		return err
	}

	cutoff := time.Now().Add(-2 * time.Hour) // Sessions inactive for 2 hours

	for _, key := range keys {
		data, err := s.client.Get(ctx, key).Result()
		if err != nil {
			continue
		}

		var session SimulationSession
		if err := json.Unmarshal([]byte(data), &session); err != nil {
			continue
		}

		if session.LastActivity.Before(cutoff) {
			s.client.Del(ctx, key)
			log.Printf("🧹 Cleaned up expired session: %s", session.ID)
		}
	}

	return nil
}

func (s *SessionService) Close() {
	if s.client != nil {
		s.client.Close()
	}
}
