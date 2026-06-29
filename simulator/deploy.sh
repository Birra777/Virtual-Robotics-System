#!/bin/bash

# Virtual Robotics Simulator - Production Deployment Script
# This script deploys the complete robotics simulation platform to Kubernetes

set -e

# Configuration
NAMESPACE="robotics-simulator"
REGISTRY="your-registry.com"
VERSION="1.0.0"
ENVIRONMENT="${1:-development}"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check prerequisites
check_prerequisites() {
    log_info "Checking prerequisites..."
    
    # Check kubectl
    if ! command -v kubectl &> /dev/null; then
        log_error "kubectl is required but not installed"
        exit 1
    fi
    
    # Check helm
    if ! command -v helm &> /dev/null; then
        log_error "helm is required but not installed"
        exit 1
    fi
    
    # Check docker
    if ! command -v docker &> /dev/null; then
        log_error "docker is required but not installed"
        exit 1
    fi
    
    # Check cluster connectivity
    if ! kubectl cluster-info &> /dev/null; then
        log_error "Unable to connect to Kubernetes cluster"
        exit 1
    fi
    
    log_success "Prerequisites check passed"
}

# Build and push images
build_images() {
    log_info "Building Docker images..."
    
    # Build C++ Engine
    log_info "Building engine image..."
    docker build -f deploy/docker/engine.Dockerfile -t $REGISTRY/vrs-engine:$VERSION .
    docker tag $REGISTRY/vrs-engine:$VERSION $REGISTRY/vrs-engine:latest
    
    # Build Go Orchestrator
    log_info "Building orchestrator image..."
    docker build -f deploy/docker/orchestrator.Dockerfile -t $REGISTRY/vrs-orchestrator:$VERSION .
    docker tag $REGISTRY/vrs-orchestrator:$VERSION $REGISTRY/vrs-orchestrator:latest
    
    # Build Go Gateway
    log_info "Building gateway image..."
    docker build -f deploy/docker/gateway.Dockerfile -t $REGISTRY/vrs-gateway:$VERSION .
    docker tag $REGISTRY/vrs-gateway:$VERSION $REGISTRY/vrs-gateway:latest
    
    log_success "Images built successfully"
}

# Push images to registry
push_images() {
    log_info "Pushing images to registry..."
    
    docker push $REGISTRY/vrs-engine:$VERSION
    docker push $REGISTRY/vrs-engine:latest
    
    docker push $REGISTRY/vrs-orchestrator:$VERSION
    docker push $REGISTRY/vrs-orchestrator:latest
    
    docker push $REGISTRY/vrs-gateway:$VERSION
    docker push $REGISTRY/vrs-gateway:latest
    
    log_success "Images pushed to registry"
}

# Create namespace
create_namespace() {
    log_info "Creating namespace..."
    kubectl apply -f deploy/k8s/namespace.yaml
    log_success "Namespace created"
}

# Deploy monitoring stack
deploy_monitoring() {
    log_info "Deploying monitoring stack..."
    
    # Add Prometheus Helm repo
    helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
    helm repo add grafana https://grafana.github.io/helm-charts
    helm repo update
    
    # Deploy Prometheus
    kubectl apply -f deploy/monitoring/prometheus.yaml
    
    # Deploy Grafana
    kubectl apply -f deploy/monitoring/grafana.yaml
    
    log_success "Monitoring stack deployed"
}

# Deploy application using Helm
deploy_application() {
    log_info "Deploying application using Helm..."
    
    # Update values for environment
    VALUES_FILE="deploy/helm/robotics-simulator/values-${ENVIRONMENT}.yaml"
    if [ ! -f "$VALUES_FILE" ]; then
        VALUES_FILE="deploy/helm/robotics-simulator/values.yaml"
    fi
    
    # Install or upgrade the application
    helm upgrade --install robotics-simulator \
        ./deploy/helm/robotics-simulator \
        --namespace $NAMESPACE \
        --values $VALUES_FILE \
        --set global.imageRegistry="${REGISTRY}/" \
        --set app.version="$VERSION" \
        --wait \
        --timeout=10m
    
    log_success "Application deployed"
}

# Wait for pods to be ready
wait_for_deployment() {
    log_info "Waiting for deployment to be ready..."
    
    # Wait for orchestrator
    kubectl wait --for=condition=available --timeout=300s \
        deployment/robotics-simulator-orchestrator -n $NAMESPACE
    
    # Wait for gateway
    kubectl wait --for=condition=available --timeout=300s \
        deployment/robotics-simulator-gateway -n $NAMESPACE
    
    log_success "Deployment is ready"
}

# Run health checks
health_check() {
    log_info "Running health checks..."
    
    # Check orchestrator health
    ORCHESTRATOR_POD=$(kubectl get pods -n $NAMESPACE -l app.kubernetes.io/component=orchestrator -o jsonpath='{.items[0].metadata.name}')
    kubectl exec -n $NAMESPACE $ORCHESTRATOR_POD -- /app/orchestrator --health-check
    
    # Check gateway health
    GATEWAY_SERVICE=$(kubectl get svc -n $NAMESPACE robotics-simulator-gateway -o jsonpath='{.status.loadBalancer.ingress[0].ip}')
    if [ -z "$GATEWAY_SERVICE" ]; then
        GATEWAY_SERVICE="localhost"
        kubectl port-forward -n $NAMESPACE svc/robotics-simulator-gateway 8081:8081 &
        PORT_FORWARD_PID=$!
        sleep 5
    fi
    
    # Test gateway health
    curl -f http://$GATEWAY_SERVICE:8081/health || {
        log_error "Gateway health check failed"
        if [ ! -z "$PORT_FORWARD_PID" ]; then
            kill $PORT_FORWARD_PID
        fi
        exit 1
    }
    
    if [ ! -z "$PORT_FORWARD_PID" ]; then
        kill $PORT_FORWARD_PID
    fi
    
    log_success "Health checks passed"
}

# Display deployment info
show_deployment_info() {
    log_info "Deployment Information"
    echo "======================="
    echo ""
    
    # Get service endpoints
    echo "Services:"
    kubectl get svc -n $NAMESPACE
    echo ""
    
    # Get pods status
    echo "Pods:"
    kubectl get pods -n $NAMESPACE
    echo ""
    
    # Show how to access the application
    GATEWAY_IP=$(kubectl get svc -n $NAMESPACE robotics-simulator-gateway -o jsonpath='{.status.loadBalancer.ingress[0].ip}')
    GRAFANA_IP=$(kubectl get svc -n $NAMESPACE grafana -o jsonpath='{.status.loadBalancer.ingress[0].ip}')
    
    echo "Access Information:"
    if [ ! -z "$GATEWAY_IP" ]; then
        echo "  API Gateway: http://$GATEWAY_IP:8081"
        echo "  gRPC Gateway: $GATEWAY_IP:8080"
    else
        echo "  Use port-forward to access services:"
        echo "  kubectl port-forward -n $NAMESPACE svc/robotics-simulator-gateway 8081:8081"
    fi
    
    if [ ! -z "$GRAFANA_IP" ]; then
        echo "  Grafana Dashboard: http://$GRAFANA_IP:3000 (admin/admin)"
    else
        echo "  kubectl port-forward -n $NAMESPACE svc/grafana 3000:3000"
    fi
    
    echo ""
    echo "Frontend Application:"
    echo "  cd ../robotics-simulator-frontend && npm start"
    echo ""
}

# Main deployment process
main() {
    echo "=========================================="
    echo "Virtual Robotics Simulator Deployment"
    echo "Environment: $ENVIRONMENT"
    echo "Version: $VERSION"
    echo "Registry: $REGISTRY"
    echo "=========================================="
    echo ""
    
    check_prerequisites
    
    if [ "$ENVIRONMENT" = "production" ]; then
        build_images
        push_images
    else
        log_warning "Skipping image build/push for development environment"
    fi
    
    create_namespace
    deploy_monitoring
    deploy_application
    wait_for_deployment
    health_check
    show_deployment_info
    
    log_success "Deployment completed successfully!"
}

# Handle cleanup on script exit
cleanup() {
    if [ ! -z "$PORT_FORWARD_PID" ]; then
        kill $PORT_FORWARD_PID 2>/dev/null || true
    fi
}
trap cleanup EXIT

# Run main function
main "$@"
