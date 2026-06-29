package main

import (
	"context"
	"log"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"google.golang.org/grpc"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/metadata"
	"google.golang.org/grpc/status"

	pb "github.com/robotics-simulation/gateway/proto"
)

type GatewayConfig struct {
	OrchestratorAddr string
	JWTSecret        []byte
}

type GatewayServer struct {
	pb.UnimplementedOrchestratorServer

	config             *GatewayConfig
	orchestratorConn   *grpc.ClientConn
	orchestratorClient pb.OrchestratorClient
}

type Claims struct {
	UserID string `json:"user_id"`
	Role   string `json:"role"`
	jwt.RegisteredClaims
}

func NewGatewayServer(config *GatewayConfig) *GatewayServer {
	if config.JWTSecret == nil {
		config.JWTSecret = []byte("development-secret-key") // TODO: Use proper secret management
	}

	// Connect to orchestrator
	conn, err := grpc.Dial(config.OrchestratorAddr, grpc.WithInsecure())
	if err != nil {
		log.Fatalf("Failed to connect to orchestrator: %v", err)
	}

	client := pb.NewOrchestratorClient(conn)

	return &GatewayServer{
		config:             config,
		orchestratorConn:   conn,
		orchestratorClient: client,
	}
}

func (s *GatewayServer) AuthInterceptor(ctx context.Context, req interface{}, info *grpc.UnaryServerInfo, handler grpc.UnaryHandler) (interface{}, error) {
	// Skip auth for health checks and public endpoints
	if info.FullMethod == "/grpc.health.v1.Health/Check" {
		return handler(ctx, req)
	}

	// Extract JWT token from metadata
	md, ok := metadata.FromIncomingContext(ctx)
	if !ok {
		return nil, status.Error(codes.Unauthenticated, "no metadata found")
	}

	tokens := md.Get("authorization")
	if len(tokens) == 0 {
		return nil, status.Error(codes.Unauthenticated, "no authorization token found")
	}

	tokenString := tokens[0]
	if len(tokenString) > 7 && tokenString[:7] == "Bearer " {
		tokenString = tokenString[7:]
	}

	// Parse and validate JWT
	claims := &Claims{}
	token, err := jwt.ParseWithClaims(tokenString, claims, func(token *jwt.Token) (interface{}, error) {
		return s.config.JWTSecret, nil
	})

	if err != nil || !token.Valid {
		return nil, status.Error(codes.Unauthenticated, "invalid token")
	}

	// Add user info to context
	newCtx := context.WithValue(ctx, "user_id", claims.UserID)
	newCtx = context.WithValue(newCtx, "user_role", claims.Role)

	return handler(newCtx, req)
}

func (s *GatewayServer) StartSession(ctx context.Context, req *pb.StartSessionRequest) (*pb.StartSessionResponse, error) {
	// Educational mode: skip auth and use request user_id or default
	userID := req.UserId
	if userID == "" {
		userID = "student"
	}

	log.Printf("Gateway: Starting session for user %s (educational mode)", userID)

	// Forward request to orchestrator
	resp, err := s.orchestratorClient.StartSession(ctx, req)
	if err != nil {
		log.Printf("Gateway: Failed to start session: %v", err)
		return nil, err
	}

	log.Printf("Gateway: Session %s started for user %s", resp.SessionId, userID)
	return resp, nil
}

func (s *GatewayServer) StopSession(ctx context.Context, req *pb.SessionId) (*pb.Empty, error) {
	log.Printf("Gateway: Stopping session %s (educational mode)", req.SessionId)

	// Forward request to orchestrator
	resp, err := s.orchestratorClient.StopSession(ctx, req)
	if err != nil {
		log.Printf("Gateway: Failed to stop session: %v", err)
		return nil, err
	}

	log.Printf("Gateway: Session %s stopped", req.SessionId)
	return resp, nil
}

func (s *GatewayServer) GetSessionStatus(ctx context.Context, req *pb.SessionId) (*pb.SessionStatus, error) {
	// Educational mode: skip auth
	return s.orchestratorClient.GetSessionStatus(ctx, req)
}

func (s *GatewayServer) checkRateLimit(userID string) error {
	// Simple rate limiting - in production this would use Redis or similar
	// For now, just check if user has tried to start too many sessions recently

	// TODO: Implement proper rate limiting
	// This could check:
	// - Sessions per minute per user
	// - Total concurrent sessions per user
	// - Global system limits

	return nil
}

func (s *GatewayServer) Shutdown(ctx context.Context) error {
	log.Println("Shutting down gateway...")

	if s.orchestratorConn != nil {
		s.orchestratorConn.Close()
	}

	return nil
}

// Helper function to generate JWT tokens (for testing/demo purposes)
func (s *GatewayServer) GenerateToken(userID, role string) (string, error) {
	claims := &Claims{
		UserID: userID,
		Role:   role,
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(24 * time.Hour)),
			IssuedAt:  jwt.NewNumericDate(time.Now()),
			NotBefore: jwt.NewNumericDate(time.Now()),
		},
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	return token.SignedString(s.config.JWTSecret)
}
