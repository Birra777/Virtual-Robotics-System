#!/bin/bash

# Robot Parts Processing CLI
# Wrapper script for the Python normalization CLI

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PYTHON_SCRIPT="$SCRIPT_DIR/normalize-parts.py"

# Default paths
DEFAULT_BLENDER="blender"
DEFAULT_INPUT_DIR="./raw_models"
DEFAULT_OUTPUT_DIR="../public/assets/parts"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

print_usage() {
    echo "Robot Parts Processing CLI"
    echo ""
    echo "Usage:"
    echo "  $0 single <input_file> <output_dir> [--part-id <id>] [--metadata <file>]"
    echo "  $0 batch <input_dir> <output_dir> [--patterns <patterns>]"
    echo "  $0 template <output_file>"
    echo "  $0 setup"
    echo ""
    echo "Commands:"
    echo "  single    Process a single 3D model file"
    echo "  batch     Process all 3D models in a directory"
    echo "  template  Generate a metadata template file"
    echo "  setup     Setup directory structure and install dependencies"
    echo ""
    echo "Options:"
    echo "  --part-id <id>       Custom part ID for single file processing"
    echo "  --metadata <file>    JSON metadata template file"
    echo "  --patterns <list>    File patterns for batch processing (default: *.obj *.fbx *.gltf *.glb)"
    echo "  --blender <path>     Path to Blender executable (default: blender)"
    echo ""
    echo "Environment Variables:"
    echo "  BLENDER_PATH         Path to Blender executable"
    echo "  PARTS_INPUT_DIR      Default input directory for raw models"
    echo "  PARTS_OUTPUT_DIR     Default output directory for processed parts"
    echo ""
    echo "Examples:"
    echo "  $0 single motor.obj ../public/assets/parts --part-id dc_motor"
    echo "  $0 batch ./raw_models ../public/assets/parts"
    echo "  $0 template metadata_template.json"
    echo ""
}

print_error() {
    echo -e "${RED}Error: $1${NC}" >&2
}

print_success() {
    echo -e "${GREEN}Success: $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}Warning: $1${NC}"
}

check_dependencies() {
    # Check if Python is available
    if ! command -v python3 &> /dev/null; then
        print_error "Python 3 is required but not installed"
        return 1
    fi

    # Check if Blender is available
    BLENDER_CMD="${BLENDER_PATH:-$DEFAULT_BLENDER}"
    if ! command -v "$BLENDER_CMD" &> /dev/null; then
        print_warning "Blender not found in PATH. Install Blender or set BLENDER_PATH environment variable"
        print_warning "Download from: https://www.blender.org/download/"
        return 1
    fi

    # Check if Python script exists
    if [[ ! -f "$PYTHON_SCRIPT" ]]; then
        print_error "Python normalization script not found: $PYTHON_SCRIPT"
        return 1
    fi

    return 0
}

setup_directories() {
    echo "Setting up directory structure..."

    # Create directory structure
    mkdir -p "$DEFAULT_INPUT_DIR"
    mkdir -p "$DEFAULT_OUTPUT_DIR"
    mkdir -p "$SCRIPT_DIR/../public/assets/textures"
    mkdir -p "$SCRIPT_DIR/../public/assets/icons"

    # Create example metadata template
    TEMPLATE_FILE="$SCRIPT_DIR/metadata_template.json"
    if [[ ! -f "$TEMPLATE_FILE" ]]; then
        python3 "$PYTHON_SCRIPT" template "$TEMPLATE_FILE"
    fi

    # Create .gitignore for raw models
    cat > "$DEFAULT_INPUT_DIR/.gitignore" << 'EOF'
# Raw 3D models - too large for git
*.obj
*.fbx
*.blend
*.max
*.maya
*.c4d

# But keep README
!README.md
EOF

    # Create README for raw models directory
    cat > "$DEFAULT_INPUT_DIR/README.md" << 'EOF'
# Raw 3D Models Directory

Place your raw 3D model files here for processing.

Supported formats:
- OBJ (.obj)
- FBX (.fbx)
- glTF (.gltf, .glb)
- Collada DAE (.dae)
- PLY (.ply)
- STL (.stl)

Usage:
```bash
# Process single model
./scripts/process-parts.sh single motor.obj ../public/assets/parts --part-id dc_motor

# Process all models in this directory
./scripts/process-parts.sh batch . ../public/assets/parts
```
EOF

    print_success "Directory structure created"
    print_success "Place your raw 3D models in: $DEFAULT_INPUT_DIR"
    print_success "Processed parts will be output to: $DEFAULT_OUTPUT_DIR"
}

process_single() {
    local input_file="$1"
    local output_dir="$2"
    shift 2

    # Parse additional arguments
    local part_id=""
    local metadata_file=""
    local blender_path="${BLENDER_PATH:-$DEFAULT_BLENDER}"

    while [[ $# -gt 0 ]]; do
        case $1 in
            --part-id)
                part_id="$2"
                shift 2
                ;;
            --metadata)
                metadata_file="$2"
                shift 2
                ;;
            --blender)
                blender_path="$2"
                shift 2
                ;;
            *)
                print_error "Unknown option: $1"
                return 1
                ;;
        esac
    done

    # Validate inputs
    if [[ ! -f "$input_file" ]]; then
        print_error "Input file not found: $input_file"
        return 1
    fi

    # Build command
    local cmd="python3 $PYTHON_SCRIPT single \"$input_file\" \"$output_dir\" --blender \"$blender_path\""

    if [[ -n "$part_id" ]]; then
        cmd="$cmd --part-id \"$part_id\""
    fi

    if [[ -n "$metadata_file" ]]; then
        if [[ ! -f "$metadata_file" ]]; then
            print_error "Metadata file not found: $metadata_file"
            return 1
        fi
        cmd="$cmd --metadata \"$metadata_file\""
    fi

    echo "Processing: $input_file"
    eval "$cmd"
}

process_batch() {
    local input_dir="$1"
    local output_dir="$2"
    shift 2

    # Parse additional arguments
    local patterns="*.obj *.fbx *.gltf *.glb"
    local blender_path="${BLENDER_PATH:-$DEFAULT_BLENDER}"

    while [[ $# -gt 0 ]]; do
        case $1 in
            --patterns)
                patterns="$2"
                shift 2
                ;;
            --blender)
                blender_path="$2"
                shift 2
                ;;
            *)
                print_error "Unknown option: $1"
                return 1
                ;;
        esac
    done

    # Validate inputs
    if [[ ! -d "$input_dir" ]]; then
        print_error "Input directory not found: $input_dir"
        return 1
    fi

    # Build command
    local cmd="python3 $PYTHON_SCRIPT batch \"$input_dir\" \"$output_dir\" --blender \"$blender_path\""

    if [[ -n "$patterns" ]]; then
        cmd="$cmd --patterns $patterns"
    fi

    echo "Batch processing: $input_dir -> $output_dir"
    eval "$cmd"
}

generate_template() {
    local output_file="$1"

    python3 "$PYTHON_SCRIPT" template "$output_file"
    print_success "Generated metadata template: $output_file"
}

main() {
    local command="$1"
    shift

    case "$command" in
        single)
            if [[ $# -lt 2 ]]; then
                print_error "Usage: $0 single <input_file> <output_dir> [options]"
                return 1
            fi
            if check_dependencies; then
                process_single "$@"
            fi
            ;;
        batch)
            if [[ $# -lt 2 ]]; then
                print_error "Usage: $0 batch <input_dir> <output_dir> [options]"
                return 1
            fi
            if check_dependencies; then
                process_batch "$@"
            fi
            ;;
        template)
            if [[ $# -lt 1 ]]; then
                print_error "Usage: $0 template <output_file>"
                return 1
            fi
            if check_dependencies; then
                generate_template "$1"
            fi
            ;;
        setup)
            setup_directories
            ;;
        help|--help|-h)
            print_usage
            ;;
        *)
            print_error "Unknown command: $command"
            print_usage
            return 1
            ;;
    esac
}

# Run main function with all arguments
main "$@"