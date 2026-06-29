# Virtual Robotics Simulator Build System
# Based on the architecture defined in REFACTOR.md

.PHONY: all clean build test proto docker deploy help

# Build configuration
BUILD_DIR := build
PROTO_DIR := proto
ENGINE_DIR := engine
SERVICES_DIR := services
FRONTEND_DIR := frontend

# Docker configuration
DOCKER_REGISTRY := localhost:5000
VERSION := $(shell git describe --tags --always --dirty)

# Default target
all: proto build

help:
	@echo "Virtual Robotics Simulator Build System"
	@echo ""
	@echo "Available targets:"
	@echo "  all          - Build everything (proto + build)"
	@echo "  proto        - Generate protobuf files"
	@echo "  build        - Build all components"
	@echo "  test         - Run all tests"
	@echo "  clean        - Clean build artifacts"
	@echo "  docker       - Build Docker images"
	@echo "  deploy       - Deploy to Kubernetes"
	@echo "  help         - Show this help"

# Generate protobuf files
proto:
	@echo "Generating protobuf files..."
	@mkdir -p $(BUILD_DIR)/proto/go
	@mkdir -p $(BUILD_DIR)/proto/cpp
	
	# Generate Go protobuf files
	protoc --proto_path=$(PROTO_DIR) \
		--go_out=$(BUILD_DIR)/proto/go \
		--go_opt=paths=source_relative \
		--go-grpc_out=$(BUILD_DIR)/proto/go \
		--go-grpc_opt=paths=source_relative \
		--grpc-gateway_out=$(BUILD_DIR)/proto/go \
		--grpc-gateway_opt=paths=source_relative \
		$(PROTO_DIR)/*.proto
	
	# Generate C++ protobuf files
	protoc --proto_path=$(PROTO_DIR) \
		--cpp_out=$(BUILD_DIR)/proto/cpp \
		--grpc_out=$(BUILD_DIR)/proto/cpp \
		--plugin=protoc-gen-grpc=`which grpc_cpp_plugin` \
		$(PROTO_DIR)/*.proto
	
	@echo "Protobuf generation complete"

# Build C++ engine
build-engine:
	@echo "Building C++ engine..."
	@mkdir -p $(BUILD_DIR)/engine
	cd $(BUILD_DIR)/engine && \
		cmake ../../$(ENGINE_DIR) \
			-DCMAKE_BUILD_TYPE=Release \
			-DCMAKE_INSTALL_PREFIX=./install && \
		make -j$(shell nproc) && \
		make install
	@echo "Engine build complete"

# Build Go services
build-services:
	@echo "Building Go services..."
	@mkdir -p $(BUILD_DIR)/bin
	
	# Copy generated proto files to services
	cp -r $(BUILD_DIR)/proto/go/* $(SERVICES_DIR)/orchestrator/proto/ || true
	cp -r $(BUILD_DIR)/proto/go/* $(SERVICES_DIR)/gateway/proto/ || true
	
	# Build orchestrator
	cd $(SERVICES_DIR)/orchestrator && \
		go mod tidy && \
		go build -o ../../$(BUILD_DIR)/bin/orchestrator .
	
	# Build gateway
	cd $(SERVICES_DIR)/gateway && \
		go mod tidy && \
		go build -o ../../$(BUILD_DIR)/bin/gateway .
	
	@echo "Services build complete"

# Build frontend (placeholder)
build-frontend:
	@echo "Building frontend..."
	@mkdir -p $(BUILD_DIR)/frontend
	# TODO: Implement frontend build (React + Three.js)
	@echo "Frontend build complete"

# Build all components
build: proto build-engine build-services build-frontend

# Run tests
test: test-engine test-services

test-engine:
	@echo "Running C++ engine tests..."
	cd $(BUILD_DIR)/engine && make test
	@echo "Engine tests complete"

test-services:
	@echo "Running Go services tests..."
	cd $(SERVICES_DIR)/orchestrator && go test ./...
	cd $(SERVICES_DIR)/gateway && go test ./...
	@echo "Services tests complete"

# Clean build artifacts
clean:
	@echo "Cleaning build artifacts..."
	rm -rf $(BUILD_DIR)
	rm -rf $(SERVICES_DIR)/*/proto/
	@echo "Clean complete"

# Docker builds
docker: docker-engine docker-orchestrator docker-gateway

docker-engine:
	@echo "Building engine Docker image..."
	docker build -t $(DOCKER_REGISTRY)/vrs-engine:$(VERSION) \
		-f deploy/docker/engine.Dockerfile .
	docker tag $(DOCKER_REGISTRY)/vrs-engine:$(VERSION) \
		$(DOCKER_REGISTRY)/vrs-engine:latest

docker-orchestrator:
	@echo "Building orchestrator Docker image..."
	docker build -t $(DOCKER_REGISTRY)/vrs-orchestrator:$(VERSION) \
		-f deploy/docker/orchestrator.Dockerfile .
	docker tag $(DOCKER_REGISTRY)/vrs-orchestrator:$(VERSION) \
		$(DOCKER_REGISTRY)/vrs-orchestrator:latest

docker-gateway:
	@echo "Building gateway Docker image..."
	docker build -t $(DOCKER_REGISTRY)/vrs-gateway:$(VERSION) \
		-f deploy/docker/gateway.Dockerfile .
	docker tag $(DOCKER_REGISTRY)/vrs-gateway:$(VERSION) \
		$(DOCKER_REGISTRY)/vrs-gateway:latest

# Push Docker images
docker-push: docker
	docker push $(DOCKER_REGISTRY)/vrs-engine:$(VERSION)
	docker push $(DOCKER_REGISTRY)/vrs-engine:latest
	docker push $(DOCKER_REGISTRY)/vrs-orchestrator:$(VERSION)
	docker push $(DOCKER_REGISTRY)/vrs-orchestrator:latest
	docker push $(DOCKER_REGISTRY)/vrs-gateway:$(VERSION)
	docker push $(DOCKER_REGISTRY)/vrs-gateway:latest

# Kubernetes deployment
deploy:
	@echo "Deploying to Kubernetes..."
	kubectl apply -f deploy/k8s/namespace.yaml
	kubectl apply -f deploy/k8s/
	@echo "Deployment complete"

# Development helpers
dev-setup:
	@echo "Setting up development environment..."
	# Install required tools
	go install google.golang.org/protobuf/cmd/protoc-gen-go@latest
	go install google.golang.org/grpc/cmd/protoc-gen-go-grpc@latest
	go install github.com/grpc-ecosystem/grpc-gateway/v2/protoc-gen-grpc-gateway@latest
	@echo "Development setup complete"

# Run local development servers
dev-run: build
	@echo "Starting development servers..."
	# Start orchestrator
	$(BUILD_DIR)/bin/orchestrator --port 50050 &
	# Start gateway
	$(BUILD_DIR)/bin/gateway --grpc-port 8080 --http-port 8081 &
	@echo "Development servers started"
	@echo "Orchestrator: localhost:50050"
	@echo "Gateway gRPC: localhost:8080"
	@echo "Gateway HTTP: localhost:8081"

# Stop development servers
dev-stop:
	@echo "Stopping development servers..."
	pkill -f orchestrator || true
	pkill -f gateway || true
	pkill -f engine_server || true
	@echo "Development servers stopped"
