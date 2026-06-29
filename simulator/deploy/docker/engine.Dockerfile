# Multi-stage Dockerfile for VRS Engine
FROM ubuntu:22.04 AS builder

# Install build dependencies
RUN apt-get update && apt-get install -y \
    build-essential \
    cmake \
    ninja-build \
    pkg-config \
    libprotobuf-dev \
    protobuf-compiler \
    libgrpc++-dev \
    libgrpc-dev \
    libbullet-dev \
    libboost-all-dev \
    git \
    && rm -rf /var/lib/apt/lists/*

# Set working directory
WORKDIR /build

# Copy source code
COPY proto/ ./proto/
COPY engine/ ./engine/

# Generate protobuf files
RUN protoc --proto_path=proto \
    --cpp_out=engine/src/generated \
    --grpc_out=engine/src/generated \
    --plugin=protoc-gen-grpc=`which grpc_cpp_plugin` \
    proto/*.proto

# Build engine
RUN mkdir -p engine/build && cd engine/build && \
    cmake .. \
        -GNinja \
        -DCMAKE_BUILD_TYPE=Release \
        -DCMAKE_INSTALL_PREFIX=/opt/vrs && \
    ninja && \
    ninja install

# Runtime image
FROM ubuntu:22.04

# Install runtime dependencies
RUN apt-get update && apt-get install -y \
    libprotobuf32 \
    libgrpc++1 \
    libbullet3.17 \
    libstdc++6 \
    && rm -rf /var/lib/apt/lists/*

# Create non-root user
RUN useradd -r -u 1000 vrs && \
    mkdir -p /app && \
    chown vrs:vrs /app

# Copy built engine
COPY --from=builder /opt/vrs/bin/engine_server /app/engine_server
COPY --from=builder /opt/vrs/lib/ /usr/local/lib/

# Set library path
ENV LD_LIBRARY_PATH=/usr/local/lib

# Switch to non-root user
USER vrs
WORKDIR /app

# Expose engine port
EXPOSE 50051

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD /app/engine_server --help > /dev/null || exit 1

# Run engine server
ENTRYPOINT ["/app/engine_server"]
CMD ["--address", "0.0.0.0:50051"]
