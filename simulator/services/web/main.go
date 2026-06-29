package main

import (
	"encoding/json"
	"log"
	"net/http"
	"time"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
)

// Simple server for testing the integrated system
type Server struct {
	router   *gin.Engine
	upgrader websocket.Upgrader
}

type HealthResponse struct {
	Status    string    `json:"status"`
	Timestamp time.Time `json:"timestamp"`
	Version   string    `json:"version"`
}

type SessionRequest struct {
	ProjectData map[string]interface{} `json:"projectData"`
}

type SessionResponse struct {
	SessionID string `json:"sessionId"`
	Status    string `json:"status"`
	Message   string `json:"message"`
}

func NewServer() *Server {
	gin.SetMode(gin.ReleaseMode)

	s := &Server{
		router: gin.New(),
		upgrader: websocket.Upgrader{
			CheckOrigin: func(r *http.Request) bool {
				return true // Allow all origins for testing
			},
		},
	}

	s.setupMiddleware()
	s.setupRoutes()

	return s
}

func (s *Server) setupMiddleware() {
	// CORS middleware
	s.router.Use(cors.New(cors.Config{
		AllowOrigins:     []string{"*"},
		AllowMethods:     []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"*"},
		ExposeHeaders:    []string{"Content-Length"},
		AllowCredentials: true,
		MaxAge:           12 * time.Hour,
	}))

	// Basic logging
	s.router.Use(gin.Logger())
	s.router.Use(gin.Recovery())
}

func (s *Server) setupRoutes() {
	// Health check endpoint
	s.router.GET("/health", s.handleHealth)

	// API routes
	api := s.router.Group("/api")
	{
		api.GET("/health", s.handleHealth)
		api.POST("/sessions/start", s.handleStartSession)
		api.POST("/sessions/:id/stop", s.handleStopSession)
		api.GET("/sessions/:id/status", s.handleSessionStatus)
		api.POST("/errors", s.handleErrorReport)
	}

	// API v1 routes (for gRPC-Gateway compatibility)
	apiv1 := s.router.Group("/api/v1")
	{
		apiv1.POST("/sessions", s.handleStartSession)
		apiv1.DELETE("/sessions/:id", s.handleStopSession)
		apiv1.GET("/sessions/:id", s.handleSessionStatus)
	}

	// WebSocket endpoint
	s.router.GET("/ws", s.handleWebSocket)

	// Static files (serve the built frontend)
	s.router.Static("/static", "./dist")
	s.router.StaticFile("/", "./dist/index.html")
	s.router.NoRoute(func(c *gin.Context) {
		c.File("./dist/index.html")
	})
}

func (s *Server) handleHealth(c *gin.Context) {
	response := HealthResponse{
		Status:    "healthy",
		Timestamp: time.Now(),
		Version:   "2.0.0-test",
	}

	c.JSON(http.StatusOK, response)
}

func (s *Server) handleStartSession(c *gin.Context) {
	var req SessionRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request format"})
		return
	}

	// Simulate session creation
	sessionID := "test-session-" + time.Now().Format("20060102-150405")

	log.Printf("Starting simulation session: %s", sessionID)

	response := SessionResponse{
		SessionID: sessionID,
		Status:    "started",
		Message:   "Simulation session started successfully (test mode)",
	}

	c.JSON(http.StatusOK, response)
}

func (s *Server) handleStopSession(c *gin.Context) {
	sessionID := c.Param("id")

	log.Printf("Stopping simulation session: %s", sessionID)

	response := SessionResponse{
		SessionID: sessionID,
		Status:    "stopped",
		Message:   "Simulation session stopped successfully",
	}

	c.JSON(http.StatusOK, response)
}

func (s *Server) handleSessionStatus(c *gin.Context) {
	sessionID := c.Param("id")

	c.JSON(http.StatusOK, gin.H{
		"sessionId": sessionID,
		"status":    "running",
		"uptime":    "5m30s",
		"objects":   3,
		"physics":   "cannon.js",
	})
}

func (s *Server) handleErrorReport(c *gin.Context) {
	var errorData map[string]interface{}
	if err := c.ShouldBindJSON(&errorData); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid error data"})
		return
	}

	// Log the error for monitoring
	errorJSON, _ := json.MarshalIndent(errorData, "", "  ")
	log.Printf("Frontend Error Report:\n%s", string(errorJSON))

	c.JSON(http.StatusOK, gin.H{"status": "logged"})
}

func (s *Server) handleWebSocket(c *gin.Context) {
	conn, err := s.upgrader.Upgrade(c.Writer, c.Request, nil)
	if err != nil {
		log.Printf("WebSocket upgrade failed: %v", err)
		return
	}
	defer conn.Close()

	log.Println("WebSocket connection established")

	// Simple echo server for testing
	for {
		messageType, message, err := conn.ReadMessage()
		if err != nil {
			log.Printf("WebSocket read error: %v", err)
			break
		}

		log.Printf("Received WebSocket message: %s", string(message))

		// Echo the message back
		if err := conn.WriteMessage(messageType, message); err != nil {
			log.Printf("WebSocket write error: %v", err)
			break
		}
	}
}

func main() {
	log.Println("🚀 Starting Robotics Simulation Platform (Test Mode)")
	log.Println("📦 Version: 2.0.0-test")
	log.Println("🔧 Mode: Integration Testing")

	server := NewServer()

	port := "3000"
	log.Printf("🌐 Server starting on port %s", port)
	log.Printf("📍 Health check: http://localhost:%s/health", port)
	log.Printf("📍 Frontend: http://localhost:%s", port)
	log.Printf("📍 API: http://localhost:%s/api", port)
	log.Printf("📍 WebSocket: ws://localhost:%s/ws", port)

	if err := server.router.Run(":" + port); err != nil {
		log.Fatalf("❌ Server failed to start: %v", err)
	}
}
