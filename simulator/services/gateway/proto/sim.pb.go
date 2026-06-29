// Simplified protobuf stub for development without protoc
// This is a minimal implementation to make the project buildable

package proto

import (
	"context"

	"google.golang.org/grpc"
)

// Message types
type StartSessionRequest struct {
	UserId        string
	World         *WorldRef
	Robots        []*RobotRef
	TargetFps     uint32
	Deterministic bool
}

type StartSessionResponse struct {
	SessionId      string
	EngineEndpoint string
}

type SessionId struct {
	SessionId string
}

type SessionStatus struct {
	SessionId string
	Active    bool
	SimTimeNs uint64
	Fps       uint32
}

type WorldRef struct {
	Id string
}

type RobotRef struct {
	Id string
}

type Empty struct{}

// Server interface
type OrchestratorServer interface {
	StartSession(context.Context, *StartSessionRequest) (*StartSessionResponse, error)
	StopSession(context.Context, *SessionId) (*Empty, error)
	GetSessionStatus(context.Context, *SessionId) (*SessionStatus, error)
}

type UnimplementedOrchestratorServer struct{}

func (*UnimplementedOrchestratorServer) StartSession(context.Context, *StartSessionRequest) (*StartSessionResponse, error) {
	panic("implement me")
}

func (*UnimplementedOrchestratorServer) StopSession(context.Context, *SessionId) (*Empty, error) {
	panic("implement me")
}

func (*UnimplementedOrchestratorServer) GetSessionStatus(context.Context, *SessionId) (*SessionStatus, error) {
	panic("implement me")
}

// Client interface
type OrchestratorClient interface {
	StartSession(ctx context.Context, in *StartSessionRequest, opts ...grpc.CallOption) (*StartSessionResponse, error)
	StopSession(ctx context.Context, in *SessionId, opts ...grpc.CallOption) (*Empty, error)
	GetSessionStatus(ctx context.Context, in *SessionId, opts ...grpc.CallOption) (*SessionStatus, error)
}

type orchestratorClient struct {
	cc grpc.ClientConnInterface
}

func NewOrchestratorClient(cc grpc.ClientConnInterface) OrchestratorClient {
	return &orchestratorClient{cc}
}

func (c *orchestratorClient) StartSession(ctx context.Context, in *StartSessionRequest, opts ...grpc.CallOption) (*StartSessionResponse, error) {
	out := new(StartSessionResponse)
	err := c.cc.Invoke(ctx, "/sim.v1.Orchestrator/StartSession", in, out, opts...)
	if err != nil {
		return nil, err
	}
	return out, nil
}

func (c *orchestratorClient) StopSession(ctx context.Context, in *SessionId, opts ...grpc.CallOption) (*Empty, error) {
	out := new(Empty)
	err := c.cc.Invoke(ctx, "/sim.v1.Orchestrator/StopSession", in, out, opts...)
	if err != nil {
		return nil, err
	}
	return out, nil
}

func (c *orchestratorClient) GetSessionStatus(ctx context.Context, in *SessionId, opts ...grpc.CallOption) (*SessionStatus, error) {
	out := new(SessionStatus)
	err := c.cc.Invoke(ctx, "/sim.v1.Orchestrator/GetSessionStatus", in, out, opts...)
	if err != nil {
		return nil, err
	}
	return out, nil
}

// Server registration
func RegisterOrchestratorServer(s *grpc.Server, srv OrchestratorServer) {
	// Simplified registration - in real protobuf this would be auto-generated
}

// Gateway handlers - placeholder for gRPC-Gateway
func RegisterOrchestratorHandlerFromEndpoint(ctx context.Context, mux interface{}, endpoint string, opts []grpc.DialOption) error {
	// Simplified implementation
	return nil
}
