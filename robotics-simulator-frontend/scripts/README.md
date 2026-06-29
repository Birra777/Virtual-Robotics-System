# Robot Parts Normalization Tools

Production-ready tools for converting raw 3D models into normalized robot parts packages for the Virtual Robotics Simulator.

## Overview

This toolset processes raw 3D models (OBJ, FBX, glTF, etc.) and converts them into simulator-ready packages containing:

- **Multiple LODs**: High, medium, and low-quality glTF models
- **Collision meshes**: Simplified physics collision geometry
- **Visual assets**: Thumbnails and icons for UI
- **Metadata**: Complete part specifications with physics, mounting points, educational content
- **Manifest integration**: Automatic updates to parts catalog

## Quick Start

```bash
# Setup directory structure
./process-parts.sh setup

# Process a single model
./process-parts.sh single motor.obj ../public/assets/parts --part-id dc_motor

# Batch process all models in a directory
./process-parts.sh batch ./raw_models ../public/assets/parts

# Generate metadata template
./process-parts.sh template metadata_template.json
```

## Installation

### Prerequisites

1. **Python 3.7+** - For the normalization CLI
2. **Blender 3.0+** - For 3D model processing
   - Download from: https://www.blender.org/download/
   - Add to PATH or set `BLENDER_PATH` environment variable

### Setup

```bash
# Clone/navigate to project
cd robotics-simulator-frontend

# Make scripts executable (Unix/macOS)
chmod +x scripts/process-parts.sh

# Setup directory structure and dependencies
./scripts/process-parts.sh setup

# Verify installation
./scripts/process-parts.sh help
```

## Usage

### Single File Processing

Process individual 3D model files:

```bash
# Basic usage
./process-parts.sh single input.obj output_directory

# With custom part ID
./process-parts.sh single chassis.fbx ../public/assets/parts --part-id chassis_basic

# With metadata template
./process-parts.sh single motor.obj ../public/assets/parts --part-id dc_motor --metadata motor_template.json

# With custom Blender path
./process-parts.sh single wheel.gltf ../public/assets/parts --blender /Applications/Blender.app/Contents/MacOS/Blender
```

### Batch Processing

Process entire directories of 3D models:

```bash
# Process all supported formats
./process-parts.sh batch ./raw_models ../public/assets/parts

# Process specific file patterns
./process-parts.sh batch ./models ../public/assets/parts --patterns "*.obj *.fbx"

# With custom Blender path
./process-parts.sh batch ./models ../public/assets/parts --blender /usr/local/blender/blender
```

### Metadata Templates

Generate and customize metadata templates:

```bash
# Generate template
./process-parts.sh template metadata_template.json

# Edit the template (example structure):
{
  "name": "Custom Motor",
  "type": "motor",
  "category": "actuators",
  "description": "High-torque servo motor",
  "physics": {
    "mass": 0.15,
    "material": "metal"
  },
  "educational": {
    "level": ["middle", "high"],
    "subjects": ["engineering", "physics"]
  }
}

# Use template in processing
./process-parts.sh single servo.obj ../public/assets/parts --metadata metadata_template.json
```

## File Structure

```
scripts/
├── normalize-parts.py      # Main Python CLI
├── blender_automation.py   # Blender automation script
├── process-parts.sh        # Shell wrapper script
└── README.md              # This documentation

raw_models/                 # Input directory for raw 3D models
├── chassis.obj
├── motor.fbx
├── wheel.gltf
└── sensor.stl

public/assets/parts/        # Output directory for processed parts
├── parts-manifest.json     # Updated catalog
├── chassis_basic/
│   ├── metadata.json
│   ├── model_high.glb
│   ├── model.glb
│   ├── model_low.glb
│   ├── collision.glb
│   ├── thumbnail.png
│   └── icon.svg
└── dc_motor/
    ├── metadata.json
    ├── model_high.glb
    ├── model.glb
    ├── model_low.glb
    ├── collision.glb
    ├── thumbnail.png
    └── icon.svg
```

## Processing Pipeline

For each input 3D model, the tools:

1. **Import** the model into Blender
2. **Calculate** dimensions and properties
3. **Generate LODs**:
   - High quality: Original geometry
   - Medium quality: 50% polygon reduction
   - Low quality: 25% polygon reduction
4. **Create collision mesh**: Simplified convex hull for physics
5. **Render visuals**:
   - 512x512 thumbnail for part library
   - 128x128 icon for UI elements
6. **Export glTF files**: All variants as GLB format
7. **Generate metadata**: Complete part specification
8. **Update manifest**: Add to parts catalog

## Supported Formats

### Input Formats
- **OBJ** (.obj) - Wavefront OBJ
- **FBX** (.fbx) - Autodesk FBX
- **glTF** (.gltf, .glb) - GL Transmission Format
- **DAE** (.dae) - Collada
- **PLY** (.ply) - Polygon File Format
- **STL** (.stl) - Stereolithography

### Output Format
- **glTF 2.0** (.glb) - Industry standard for 3D web

## Configuration

### Environment Variables

```bash
# Blender executable path
export BLENDER_PATH="/Applications/Blender.app/Contents/MacOS/Blender"

# Default input directory
export PARTS_INPUT_DIR="./raw_models"

# Default output directory
export PARTS_OUTPUT_DIR="../public/assets/parts"
```

### Metadata Structure

Generated metadata includes:

```json
{
  "schema_version": "1.0.0",
  "part_id": "dc_motor",
  "name": "DC Motor",
  "type": "motor",
  "category": "actuators",
  "physics": {
    "mass": 0.2,
    "inertia_tensor": {...},
    "material": "metal"
  },
  "dimensions": {
    "length": 0.070,
    "diameter": 0.037,
    "bounding_box": {...}
  },
  "mount_points": [...],
  "educational": {...},
  "programming": {...},
  "assets": {
    "model_high": "model_high.glb",
    "model_medium": "model.glb",
    "model_low": "model_low.glb",
    "collision": "collision.glb",
    "thumbnail": "thumbnail.png",
    "icon": "icon.svg"
  }
}
```

## Integration

The processed parts integrate automatically with:

- **Robot Builder UI**: Parts appear in drag-drop library
- **3D Visualization**: LODs used based on distance/performance
- **Physics Simulation**: Collision meshes for realistic physics
- **Educational Content**: Metadata drives learning features

## Troubleshooting

### Common Issues

**Blender not found:**
```bash
# Install Blender and add to PATH, or:
export BLENDER_PATH="/path/to/blender"
```

**Python dependencies:**
```bash
# Install required Python packages
pip3 install mathutils
```

**Permission errors:**
```bash
# Make scripts executable
chmod +x scripts/process-parts.sh
```

**Large file processing:**
```bash
# For very large models, increase Blender timeout
# Edit normalize-parts.py, line ~150:
result = subprocess.run(cmd, capture_output=True, text=True, timeout=600)  # 10 minutes
```

### Debug Mode

Enable verbose output:

```bash
# Add debug flag to Python script calls
python3 normalize-parts.py single input.obj output/ --debug
```

## Performance

### Processing Times
- **Simple parts** (< 10k polygons): 30-60 seconds
- **Complex parts** (10k-100k polygons): 2-5 minutes
- **High-detail parts** (> 100k polygons): 5-15 minutes

### Optimization Tips
- Use medium-quality source models (10k-50k polygons)
- Pre-clean geometry in modeling software
- Use appropriate materials (PBR textures)
- Batch process overnight for large catalogs

## Contributing

To extend the normalization tools:

1. **Add new input formats**: Modify `import_model()` in `blender_automation.py`
2. **Custom LOD algorithms**: Update `generate_lods()` method
3. **Enhanced metadata**: Extend metadata generation pipeline
4. **Quality validation**: Add geometry validation steps

## License

MIT License - See project root for details.

---

*Part of the Virtual Robotics Simulator project - Production-ready tools for K-12 educational robotics.*