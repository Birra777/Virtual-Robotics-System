#!/bin/bash

# Test script for Virtual Robotics Simulator
# This script demonstrates the complete system functionality

set -e

echo "=== Virtual Robotics Simulator System Test ==="

# Configuration
GATEWAY_HTTP="http://localhost:8081"
GATEWAY_GRPC="localhost:8080"
ORCHESTRATOR="localhost:50050"

# Test JWT token (development only)
JWT_TOKEN="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX2lkIjoidGVzdF91c2VyIiwicm9sZSI6InN0dWRlbnQiLCJleHAiOjk5OTk5OTk5OTl9.demo_token"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

print_status() {
    echo -e "${YELLOW}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Function to check if service is running
check_service() {
    local service_name=$1
    local endpoint=$2
    local max_attempts=30
    local attempt=1

    print_status "Checking $service_name at $endpoint..."
    
    while [ $attempt -le $max_attempts ]; do
        if curl -s -f "$endpoint" > /dev/null 2>&1; then
            print_success "$service_name is running"
            return 0
        fi
        
        echo -n "."
        sleep 1
        attempt=$((attempt + 1))
    done
    
    print_error "$service_name is not responding after $max_attempts attempts"
    return 1
}

# Function to start services in development mode
start_services() {
    print_status "Starting simulation services..."
    
    # Check if services are already running
    if pgrep -f "orchestrator" > /dev/null; then
        print_status "Orchestrator already running"
    else
        print_status "Starting orchestrator..."
        cd simulator
        nohup ./build/bin/orchestrator --port 50050 > logs/orchestrator.log 2>&1 &
        cd ..
    fi
    
    if pgrep -f "gateway" > /dev/null; then
        print_status "Gateway already running"
    else
        print_status "Starting gateway..."
        cd simulator
        nohup ./build/bin/gateway --grpc-port 8080 --http-port 8081 --orchestrator localhost:50050 > logs/gateway.log 2>&1 &
        cd ..
    fi
    
    # Wait for services to be ready
    sleep 3
}

# Function to test session lifecycle
test_session_lifecycle() {
    print_status "Testing session lifecycle..."
    
    # Start a session
    print_status "Starting simulation session..."
    local session_response=$(curl -s -X POST "$GATEWAY_HTTP/api/v1/sessions" \
        -H "Content-Type: application/json" \
        -H "Authorization: Bearer $JWT_TOKEN" \
        -d '{
            "user_id": "test_user",
            "world": {"id": "test_world", "name": "Test World"},
            "robots": [{"id": "test_robot", "name": "Test Robot"}],
            "target_fps": 60,
            "deterministic": false
        }')
    
    if [ $? -eq 0 ]; then
        print_success "Session creation request sent"
        echo "Response: $session_response"
        
        # Extract session ID (simplified - would use jq in production)
        local session_id=$(echo "$session_response" | grep -o '"session_id":"[^"]*"' | cut -d'"' -f4)
        
        if [ -n "$session_id" ]; then
            print_success "Session created with ID: $session_id"
            
            # Test session status
            print_status "Checking session status..."
            curl -s -X GET "$GATEWAY_HTTP/api/v1/sessions/$session_id/status" \
                -H "Authorization: Bearer $JWT_TOKEN"
            
            # Test robot control
            print_status "Testing robot control..."
            curl -s -X POST "$GATEWAY_HTTP/api/v1/control" \
                -H "Content-Type: application/json" \
                -H "Authorization: Bearer $JWT_TOKEN" \
                -d "{
                    \"session_id\": \"$session_id\",
                    \"robot_id\": \"test_robot\",
                    \"actuators\": [0.5, -0.3, 0.0]
                }"
            
            # Wait a bit for simulation to run
            print_status "Running simulation for 5 seconds..."
            sleep 5
            
            # Stop the session
            print_status "Stopping session..."
            curl -s -X DELETE "$GATEWAY_HTTP/api/v1/sessions/$session_id" \
                -H "Authorization: Bearer $JWT_TOKEN"
            
            print_success "Session lifecycle test completed"
        else
            print_error "Failed to extract session ID from response"
            return 1
        fi
    else
        print_error "Failed to create session"
        return 1
    fi
}

# Function to test engine directly
test_engine_direct() {
    print_status "Testing engine directly with gRPC..."
    
    # This would use grpcurl or similar tool to test the engine directly
    # For now, we'll just check if we can reach the orchestrator
    
    if command -v grpcurl > /dev/null; then
        print_status "Testing orchestrator gRPC interface..."
        grpcurl -plaintext -d '{"user_id":"test_user","world":{"id":"test"},"target_fps":60}' \
            $ORCHESTRATOR sim.v1.Orchestrator/StartSession
    else
        print_status "grpcurl not available, skipping direct gRPC test"
    fi
}

# Function to run performance test
test_performance() {
    print_status "Running basic performance test..."
    
    # Simple load test with multiple concurrent sessions
    local num_sessions=5
    print_status "Creating $num_sessions concurrent sessions..."
    
    for i in $(seq 1 $num_sessions); do
        curl -s -X POST "$GATEWAY_HTTP/api/v1/sessions" \
            -H "Content-Type: application/json" \
            -H "Authorization: Bearer $JWT_TOKEN" \
            -d "{
                \"user_id\": \"perf_test_user_$i\",
                \"world\": {\"id\": \"perf_world\"},
                \"robots\": [{\"id\": \"robot_$i\"}],
                \"target_fps\": 30
            }" &
    done
    
    wait
    print_success "Performance test completed"
}

# Function to cleanup
cleanup() {
    print_status "Cleaning up test processes..."
    
    # Stop any test sessions
    # In a real implementation, we'd track session IDs and clean them up
    
    # Stop services if we started them
    if [ "$STARTED_SERVICES" = "true" ]; then
        print_status "Stopping services..."
        pkill -f orchestrator || true
        pkill -f gateway || true
        pkill -f engine_server || true
    fi
    
    print_status "Cleanup completed"
}

# Main test execution
main() {
    # Setup
    mkdir -p simulator/logs
    
    # Check if we need to start services
    if ! pgrep -f "orchestrator" > /dev/null || ! pgrep -f "gateway" > /dev/null; then
        start_services
        STARTED_SERVICES="true"
        sleep 5  # Give services time to start
    fi
    
    # Set up cleanup trap
    trap cleanup EXIT
    
    # Run tests
    print_status "Beginning system tests..."
    
    # Check service health
    check_service "Gateway HTTP" "$GATEWAY_HTTP/health" || exit 1
    
    # Run test suite
    test_session_lifecycle || exit 1
    test_engine_direct
    test_performance
    
    print_success "All system tests completed successfully!"
    
    print_status "System is ready for use:"
    echo "  - Gateway HTTP: $GATEWAY_HTTP"
    echo "  - Gateway gRPC: $GATEWAY_GRPC"
    echo "  - Orchestrator: $ORCHESTRATOR"
    echo ""
    echo "Example usage:"
    echo "  curl -X POST $GATEWAY_HTTP/api/v1/sessions \\"
    echo "    -H 'Authorization: Bearer $JWT_TOKEN' \\"
    echo "    -d '{\"user_id\":\"student1\",\"world\":{\"id\":\"demo\"}}'"
}

# Run main function
main "$@"
