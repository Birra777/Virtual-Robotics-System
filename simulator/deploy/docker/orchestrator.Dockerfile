# Multi-stage Dockerfile for VRS Orchestrator
FROM golang:1.21-alpine AS builder

# Install build dependencies
RUN apk add --no-cache git protobuf protobuf-dev

# Set working directory
WORKDIR /build

# Copy go mod files
COPY services/orchestrator/go.mod services/orchestrator/go.sum ./

# Download dependencies
RUN go mod download

# Copy source code
COPY services/orchestrator/ ./

# Build orchestrator
RUN CGO_ENABLED=0 GOOS=linux go build -a -installsuffix cgo -o orchestrator .

# Runtime image
FROM alpine:3.18

# Install runtime dependencies
RUN apk add --no-cache ca-certificates

# Create non-root user
RUN adduser -D -u 1000 vrs

# Create app directory
RUN mkdir -p /app && chown vrs:vrs /app

# Copy built orchestrator
COPY --from=builder /build/orchestrator /app/orchestrator

# Switch to non-root user
USER vrs
WORKDIR /app

# Expose orchestrator port
EXPOSE 50050

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD /app/orchestrator -h > /dev/null || exit 1

# Run orchestrator
ENTRYPOINT ["/app/orchestrator"]
CMD ["--port", "50050"]
