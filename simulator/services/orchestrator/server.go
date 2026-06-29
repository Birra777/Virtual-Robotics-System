package main

import (
	"context"
	"fmt"
	"log"
	"os/exec"
	"sync"
	"time"

	"github.com/google/uuid"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"

	pb "github.com/robotics-simulation/orchestrator/proto"
)

type OrchestratorConfig struct {
	EngineImage string
	Kubeconfig  string
}

type SessionInfo struct {
	ID             string
	UserID         string
	EngineEndpoint string
	ProcessID      int
	StartTime      time.Time
	Active         bool
}

type OrchestratorServer struct {
	pb.UnimplementedOrchestratorServer

	config   *OrchestratorConfig
	sessions map[string]*SessionInfo
	mutex    sync.RWMutex
}

func NewOrchestratorServer(config *OrchestratorConfig) (*OrchestratorServer, error) {
	return &OrchestratorServer{
		config:   config,
		sessions: make(map[string]*SessionInfo),
	}, nil
}

func (s *OrchestratorServer) StartSession(ctx context.Context, req *pb.StartSessionRequest) (*pb.StartSessionResponse, error) {
	s.mutex.Lock()
	defer s.mutex.Unlock()

	// Generate unique session ID
	sessionID := uuid.New().String()

	log.Printf("Starting session %s for user %s", sessionID, req.UserId)

	// Validate request
	if req.UserId == "" {
		return nil, status.Error(codes.InvalidArgument, "user_id is required")
	}

	// Check if user already has an active session (simple quota control)
	for _, session := range s.sessions {
		if session.UserID == req.UserId && session.Active {
			return nil, status.Error(codes.ResourceExhausted, "user already has an active session")
		}
	}

	// Start engine process
	engineEndpoint, processID, err := s.startEngineProcess(sessionID, req)
	if err != nil {
		return nil, status.Errorf(codes.Internal, "failed to start engine: %v", err)
	}

	// Store session info
	session := &SessionInfo{
		ID:             sessionID,
		UserID:         req.UserId,
		EngineEndpoint: engineEndpoint,
		ProcessID:      processID,
		StartTime:      time.Now(),
		Active:         true,
	}
	s.sessions[sessionID] = session

	log.Printf("Session %s started successfully, engine at %s", sessionID, engineEndpoint)

	return &pb.StartSessionResponse{
		SessionId:      sessionID,
		EngineEndpoint: engineEndpoint,
	}, nil
}

func (s *OrchestratorServer) StopSession(ctx context.Context, req *pb.SessionId) (*pb.Empty, error) {
	s.mutex.Lock()
	defer s.mutex.Unlock()

	session, exists := s.sessions[req.SessionId]
	if !exists {
		return nil, status.Error(codes.NotFound, "session not found")
	}

	log.Printf("Stopping session %s", req.SessionId)

	// Stop the engine process
	if err := s.stopEngineProcess(session); err != nil {
		log.Printf("Error stopping engine process for session %s: %v", req.SessionId, err)
	}

	// Mark session as inactive
	session.Active = false

	log.Printf("Session %s stopped", req.SessionId)

	return &pb.Empty{}, nil
}

func (s *OrchestratorServer) GetSessionStatus(ctx context.Context, req *pb.SessionId) (*pb.SessionStatus, error) {
	s.mutex.RLock()
	defer s.mutex.RUnlock()

	session, exists := s.sessions[req.SessionId]
	if !exists {
		return nil, status.Error(codes.NotFound, "session not found")
	}

	// Check if process is still running
	if session.Active {
		if !s.isProcessRunning(session.ProcessID) {
			session.Active = false
		}
	}

	return &pb.SessionStatus{
		SessionId: session.ID,
		Active:    session.Active,
		SimTimeNs: 0,  // TODO: Get from engine
		Fps:       60, // TODO: Get from engine
	}, nil
}

func (s *OrchestratorServer) Shutdown(ctx context.Context) error {
	s.mutex.Lock()
	defer s.mutex.Unlock()

	log.Println("Shutting down orchestrator...")

	// Stop all active sessions
	for sessionID, session := range s.sessions {
		if session.Active {
			log.Printf("Stopping session %s during shutdown", sessionID)
			if err := s.stopEngineProcess(session); err != nil {
				log.Printf("Error stopping session %s: %v", sessionID, err)
			}
		}
	}

	return nil
}

func (s *OrchestratorServer) startEngineProcess(sessionID string, req *pb.StartSessionRequest) (string, int, error) {
	// For this implementation, we'll start the engine as a local process
	// In production, this would create a Kubernetes pod or container

	// Find available port for engine
	port := s.findAvailablePort()
	if port == 0 {
		return "", 0, fmt.Errorf("no available ports")
	}

	engineEndpoint := fmt.Sprintf("localhost:%d", port)

	// Prepare engine command
	args := []string{
		"--address", fmt.Sprintf("0.0.0.0:%d", port),
	}

	if req.Deterministic {
		args = append(args, "--deterministic")
	}

	// Start engine process
	cmd := exec.Command("./engine_server", args...)

	// Set environment variables
	cmd.Env = append(cmd.Env, fmt.Sprintf("SESSION_ID=%s", sessionID))

	if err := cmd.Start(); err != nil {
		return "", 0, fmt.Errorf("failed to start engine process: %v", err)
	}

	processID := cmd.Process.Pid

	// Wait a moment for the engine to start
	time.Sleep(1 * time.Second)

	// TODO: Implement proper health check to ensure engine is ready

	return engineEndpoint, processID, nil
}

func (s *OrchestratorServer) stopEngineProcess(session *SessionInfo) error {
	if session.ProcessID == 0 {
		return nil
	}

	// Find process and terminate it
	cmd := exec.Command("kill", fmt.Sprintf("%d", session.ProcessID))
	return cmd.Run()
}

func (s *OrchestratorServer) isProcessRunning(pid int) bool {
	if pid == 0 {
		return false
	}

	// Check if process exists (Unix-specific)
	cmd := exec.Command("kill", "-0", fmt.Sprintf("%d", pid))
	err := cmd.Run()
	return err == nil
}

func (s *OrchestratorServer) findAvailablePort() int {
	// Simple port allocation starting from 51000
	// In production, this would be more sophisticated
	for port := 51000; port < 52000; port++ {
		if s.isPortAvailable(port) {
			return port
		}
	}
	return 0
}

func (s *OrchestratorServer) isPortAvailable(port int) bool {
	// Check if any active session is using this port
	for _, session := range s.sessions {
		if session.Active && session.EngineEndpoint == fmt.Sprintf("localhost:%d", port) {
			return false
		}
	}
	return true
}
