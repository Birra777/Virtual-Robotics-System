#!/usr/bin/env python3
"""
Robot Parts Normalization CLI
Converts incoming 3D models into normalized packages for the robotics simulator.
Generates glTF models, collision meshes, thumbnails, LODs, and metadata.
"""

import os
import sys
import json
import argparse
import shutil
import subprocess
from pathlib import Path
from typing import Dict, List, Optional, Tuple
import uuid
from datetime import datetime

class PartsNormalizer:
    """Main class for normalizing robot parts into simulator-ready packages"""

    def __init__(self, blender_path: str = "blender"):
        self.blender_path = blender_path
        self.script_dir = Path(__file__).parent
        self.blender_script = self.script_dir / "blender_automation.py"

    def normalize_part(self,
                      input_file: Path,
                      output_dir: Path,
                      part_id: Optional[str] = None,
                      metadata_template: Optional[Dict] = None) -> Dict:
        """
        Normalize a single part into simulator-ready package

        Args:
            input_file: Path to input 3D model (OBJ, FBX, GLTF, etc.)
            output_dir: Directory to write normalized package
            part_id: Optional part ID (generates UUID if not provided)
            metadata_template: Optional metadata template

        Returns:
            Dictionary with processing results and file paths
        """

        if not input_file.exists():
            raise FileNotFoundError(f"Input file not found: {input_file}")

        # Generate part ID if not provided
        if not part_id:
            part_id = str(uuid.uuid4())

        part_dir = output_dir / part_id
        part_dir.mkdir(parents=True, exist_ok=True)

        print(f"Processing {input_file.name} -> {part_id}")

        # Run Blender automation script
        blender_result = self._run_blender_processing(input_file, part_dir, part_id)

        # Generate metadata
        metadata = self._generate_metadata(part_id, input_file, metadata_template, blender_result)
        metadata_path = part_dir / "metadata.json"

        with open(metadata_path, 'w') as f:
            json.dump(metadata, f, indent=2)

        # Generate manifest entry
        manifest_entry = self._create_manifest_entry(part_id, metadata, blender_result)

        return {
            "part_id": part_id,
            "status": "success",
            "files_generated": blender_result["files"],
            "metadata_path": str(metadata_path),
            "manifest_entry": manifest_entry,
            "processing_log": blender_result.get("log", [])
        }

    def _run_blender_processing(self, input_file: Path, part_dir: Path, part_id: str) -> Dict:
        """Run Blender automation script for model processing"""

        cmd = [
            self.blender_path,
            "--background",
            "--python", str(self.blender_script),
            "--",
            "--input", str(input_file),
            "--output", str(part_dir),
            "--part-id", part_id
        ]

        print(f"Running: {' '.join(cmd)}")

        try:
            result = subprocess.run(cmd, capture_output=True, text=True, timeout=300)

            if result.returncode != 0:
                print(f"Blender processing failed: {result.stderr}")
                return {
                    "status": "error",
                    "error": result.stderr,
                    "files": []
                }

            # Parse Blender output for generated files
            generated_files = []
            log_lines = result.stdout.split('\n')

            for line in log_lines:
                if line.startswith("GENERATED:"):
                    file_path = line.replace("GENERATED:", "").strip()
                    generated_files.append(file_path)

            return {
                "status": "success",
                "files": generated_files,
                "log": log_lines,
                "blender_output": result.stdout
            }

        except subprocess.TimeoutExpired:
            return {
                "status": "error",
                "error": "Blender processing timed out (300s)",
                "files": []
            }
        except Exception as e:
            return {
                "status": "error",
                "error": str(e),
                "files": []
            }

    def _generate_metadata(self, part_id: str, input_file: Path, template: Optional[Dict], blender_result: Dict) -> Dict:
        """Generate metadata.json for the part"""

        # Start with template or default structure
        metadata = template.copy() if template else {}

        # Core metadata
        metadata.update({
            "schema_version": "1.0.0",
            "part_id": part_id,
            "name": metadata.get("name", input_file.stem.replace('_', ' ').title()),
            "type": metadata.get("type", "generic"),
            "category": metadata.get("category", "custom"),
            "description": metadata.get("description", f"Custom part generated from {input_file.name}"),
            "created_at": datetime.utcnow().isoformat() + "Z",
            "updated_at": datetime.utcnow().isoformat() + "Z",
        })

        # Asset URLs
        metadata["assets"] = {
            "model_high": "model_high.glb",
            "model_medium": "model.glb",
            "model_low": "model_low.glb",
            "collision": "collision.glb",
            "thumbnail": "thumbnail.png",
            "icon": "icon.svg"
        }

        # Default physics (can be overridden by template)
        if "physics" not in metadata:
            metadata["physics"] = {
                "mass": 0.1,
                "center_of_mass": [0.0, 0.0, 0.0],
                "inertia_tensor": {
                    "ixx": 0.001, "iyy": 0.001, "izz": 0.001,
                    "ixy": 0.0, "ixz": 0.0, "iyz": 0.0
                },
                "material": "plastic",
                "friction": {"mu1": 0.6, "mu2": 0.6},
                "restitution": 0.3
            }

        # Default dimensions (will be calculated by Blender)
        if "dimensions" not in metadata:
            metadata["dimensions"] = {
                "length": 0.05,
                "width": 0.05,
                "height": 0.05,
                "units": "meters"
            }

        # Educational metadata
        if "educational" not in metadata:
            metadata["educational"] = {
                "level": ["middle", "high"],
                "subjects": ["engineering", "design"],
                "difficulty": "beginner",
                "learning_objectives": [
                    "Understand 3D modeling concepts",
                    "Learn about mechanical design"
                ]
            }

        # Tags and search keywords
        metadata.setdefault("tags", ["custom", "3d_printed"])
        metadata.setdefault("search_keywords", [metadata["name"].lower(), metadata["type"], "custom"])

        return metadata

    def _create_manifest_entry(self, part_id: str, metadata: Dict, blender_result: Dict) -> Dict:
        """Create manifest entry for parts-manifest.json"""

        return {
            "part_id": part_id,
            "name": metadata["name"],
            "type": metadata["type"],
            "category": metadata["category"],
            "tags": metadata.get("tags", []),
            "priority": metadata.get("priority", 3),
            "source": "custom",
            "license": metadata.get("license", "MIT"),
            "description": metadata["description"],
            "model_url": f"/assets/parts/{part_id}/model.glb",
            "thumbnail_url": f"/assets/parts/{part_id}/thumbnail.png",
            "icon_url": f"/assets/parts/{part_id}/icon.svg",
            "metadata_url": f"/assets/parts/{part_id}/metadata.json",
            "physics": metadata.get("physics", {}),
            "dimensions": metadata.get("dimensions", {}),
            "educational_level": metadata.get("educational", {}).get("level", ["middle", "high"])
        }

    def batch_normalize(self,
                       input_dir: Path,
                       output_dir: Path,
                       file_patterns: List[str] = ["*.obj", "*.fbx", "*.gltf", "*.glb"]) -> Dict:
        """
        Batch normalize multiple parts from input directory

        Args:
            input_dir: Directory containing input 3D models
            output_dir: Directory for normalized parts output
            file_patterns: File patterns to match for processing

        Returns:
            Dictionary with batch processing results
        """

        if not input_dir.exists():
            raise FileNotFoundError(f"Input directory not found: {input_dir}")

        output_dir.mkdir(parents=True, exist_ok=True)

        # Find all matching files
        input_files = []
        for pattern in file_patterns:
            input_files.extend(input_dir.glob(pattern))

        if not input_files:
            return {
                "status": "warning",
                "message": f"No files found matching patterns: {file_patterns}",
                "processed": []
            }

        print(f"Found {len(input_files)} files to process")

        # Process each file
        results = []
        errors = []

        for input_file in input_files:
            try:
                part_id = input_file.stem.lower().replace(' ', '_')
                result = self.normalize_part(input_file, output_dir, part_id)
                results.append(result)
                print(f"✓ Processed {input_file.name}")

            except Exception as e:
                error = {
                    "file": str(input_file),
                    "error": str(e)
                }
                errors.append(error)
                print(f"✗ Failed to process {input_file.name}: {e}")

        # Generate updated manifest
        manifest_path = output_dir / "parts-manifest.json"
        self._update_manifest(manifest_path, results)

        return {
            "status": "completed",
            "total_files": len(input_files),
            "successful": len(results),
            "failed": len(errors),
            "results": results,
            "errors": errors,
            "manifest_path": str(manifest_path)
        }

    def _update_manifest(self, manifest_path: Path, results: List[Dict]):
        """Update or create parts-manifest.json with new parts"""

        # Load existing manifest or create new one
        if manifest_path.exists():
            with open(manifest_path, 'r') as f:
                manifest = json.load(f)
        else:
            manifest = {
                "schema_version": "1.0.0",
                "generated_at": datetime.utcnow().isoformat() + "Z",
                "manifest_version": "1.0.0",
                "total_parts": 0,
                "categories": [],
                "parts": []
            }

        # Add new parts
        existing_ids = {part["part_id"] for part in manifest["parts"]}

        for result in results:
            if result["status"] == "success":
                entry = result["manifest_entry"]
                if entry["part_id"] not in existing_ids:
                    manifest["parts"].append(entry)

        # Update manifest metadata
        manifest["total_parts"] = len(manifest["parts"])
        manifest["generated_at"] = datetime.utcnow().isoformat() + "Z"

        # Update categories
        categories = set(manifest.get("categories", []))
        for part in manifest["parts"]:
            categories.add(part["category"])
        manifest["categories"] = sorted(list(categories))

        # Save updated manifest
        with open(manifest_path, 'w') as f:
            json.dump(manifest, f, indent=2)

        print(f"Updated manifest: {len(manifest['parts'])} total parts")


def create_metadata_template() -> Dict:
    """Create a template for part metadata"""
    return {
        "name": "Custom Part",
        "type": "generic",
        "category": "custom",
        "description": "Custom 3D printed part",
        "priority": 3,
        "license": "MIT",
        "physics": {
            "mass": 0.05,
            "material": "plastic",
            "friction": {"mu1": 0.6, "mu2": 0.6},
            "restitution": 0.3
        },
        "educational": {
            "level": ["middle", "high"],
            "subjects": ["engineering", "design", "3d_printing"],
            "difficulty": "beginner"
        },
        "tags": ["custom", "3d_printed", "diy"]
    }


def main():
    parser = argparse.ArgumentParser(description="Robot Parts Normalization CLI")

    subparsers = parser.add_subparsers(dest="command", help="Available commands")

    # Single file processing
    single_parser = subparsers.add_parser("single", help="Process single 3D model file")
    single_parser.add_argument("input", type=Path, help="Input 3D model file")
    single_parser.add_argument("output", type=Path, help="Output directory for normalized part")
    single_parser.add_argument("--part-id", help="Custom part ID (generates UUID if not provided)")
    single_parser.add_argument("--metadata", type=Path, help="JSON metadata template file")
    single_parser.add_argument("--blender", default="blender", help="Path to Blender executable")

    # Batch processing
    batch_parser = subparsers.add_parser("batch", help="Batch process directory of 3D models")
    batch_parser.add_argument("input_dir", type=Path, help="Input directory containing 3D models")
    batch_parser.add_argument("output_dir", type=Path, help="Output directory for normalized parts")
    batch_parser.add_argument("--patterns", nargs="+", default=["*.obj", "*.fbx", "*.gltf", "*.glb"],
                             help="File patterns to match")
    batch_parser.add_argument("--blender", default="blender", help="Path to Blender executable")

    # Template generation
    template_parser = subparsers.add_parser("template", help="Generate metadata template")
    template_parser.add_argument("output", type=Path, help="Output path for template JSON")

    args = parser.parse_args()

    if not args.command:
        parser.print_help()
        return

    if args.command == "template":
        template = create_metadata_template()
        with open(args.output, 'w') as f:
            json.dump(template, f, indent=2)
        print(f"Generated metadata template: {args.output}")
        return

    # Initialize normalizer
    normalizer = PartsNormalizer(args.blender)

    try:
        if args.command == "single":
            # Load metadata template if provided
            metadata_template = None
            if args.metadata and args.metadata.exists():
                with open(args.metadata, 'r') as f:
                    metadata_template = json.load(f)

            result = normalizer.normalize_part(
                args.input, args.output, args.part_id, metadata_template
            )

            print(f"\nProcessing complete!")
            print(f"Part ID: {result['part_id']}")
            print(f"Files generated: {len(result['files_generated'])}")
            print(f"Metadata: {result['metadata_path']}")

        elif args.command == "batch":
            result = normalizer.batch_normalize(
                args.input_dir, args.output_dir, args.patterns
            )

            print(f"\nBatch processing complete!")
            print(f"Total files: {result['total_files']}")
            print(f"Successful: {result['successful']}")
            print(f"Failed: {result['failed']}")
            print(f"Manifest updated: {result['manifest_path']}")

            if result['errors']:
                print(f"\nErrors:")
                for error in result['errors']:
                    print(f"  {error['file']}: {error['error']}")

    except Exception as e:
        print(f"Error: {e}")
        sys.exit(1)


if __name__ == "__main__":
    main()