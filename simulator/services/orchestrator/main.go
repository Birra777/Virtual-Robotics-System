package main

import (
	"context"
	"flag"
	"fmt"
	"log"
	"net"
	"os"
	"os/signal"
	"syscall"

	"google.golang.org/grpc"
	"google.golang.org/grpc/reflection"

	pb "github.com/robotics-simulation/orchestrator/proto"
)

var (
	port        = flag.Int("port", 50050, "The server port")
	engineImage = flag.String("engine-image", "vrs-engine:latest", "Container image for the engine")
	kubeconfig  = flag.String("kubeconfig", "", "Path to kubeconfig file")
)

func main() {
	flag.Parse()

	// Create orchestrator server
	server, err := NewOrchestratorServer(&OrchestratorConfig{
		EngineImage: *engineImage,
		Kubeconfig:  *kubeconfig,
	})
	if err != nil {
		log.Fatalf("Failed to create orchestrator server: %v", err)
	}

	// Setup gRPC server
	lis, err := net.Listen("tcp", fmt.Sprintf(":%d", *port))
	if err != nil {
		log.Fatalf("Failed to listen: %v", err)
	}

	grpcServer := grpc.NewServer(
		grpc.MaxRecvMsgSize(32*1024*1024), // 32MB
		grpc.MaxSendMsgSize(32*1024*1024), // 32MB
	)

	pb.RegisterOrchestratorServer(grpcServer, server)
	reflection.Register(grpcServer)

	// Graceful shutdown
	sigCh := make(chan os.Signal, 1)
	signal.Notify(sigCh, syscall.SIGINT, syscall.SIGTERM)

	go func() {
		<-sigCh
		log.Println("Shutting down server...")
		grpcServer.GracefulStop()
		server.Shutdown(context.Background())
	}()

	log.Printf("Orchestrator server listening on port %d", *port)
	log.Printf("Engine image: %s", *engineImage)

	if err := grpcServer.Serve(lis); err != nil {
		log.Fatalf("Failed to serve: %v", err)
	}
}
