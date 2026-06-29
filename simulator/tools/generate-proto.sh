#!/bin/bash

# Unix/Linux script for protobuf generation

set -e

echo "Generating protobuf files..."

# Create output directories
mkdir -p build/proto/go
mkdir -p build/proto/cpp

# Generate Go protobuf files
echo "Generating Go files..."
protoc --proto_path=proto \
    --go_out=build/proto/go \
    --go_opt=paths=source_relative \
    --go-grpc_out=build/proto/go \
    --go-grpc_opt=paths=source_relative \
    --grpc-gateway_out=build/proto/go \
    --grpc-gateway_opt=paths=source_relative \
    proto/*.proto

# Generate C++ protobuf files
echo "Generating C++ files..."
protoc --proto_path=proto \
    --cpp_out=build/proto/cpp \
    --grpc_out=build/proto/cpp \
    --plugin=protoc-gen-grpc=`which grpc_cpp_plugin` \
    proto/*.proto

# Copy Go files to services
echo "Copying Go files to services..."
cp -r build/proto/go/* services/orchestrator/proto/ 2>/dev/null || true
cp -r build/proto/go/* services/gateway/proto/ 2>/dev/null || true

echo "Protobuf generation complete!"
