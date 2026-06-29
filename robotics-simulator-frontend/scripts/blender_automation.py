"""
Blender Automation Script for Robot Parts Normalization
Processes 3D models to generate glTF files, collision meshes, thumbnails, and LODs.

Usage:
  blender --background --python blender_automation.py -- --input model.obj --output /path/to/output --part-id motor_dc
"""

import bpy
import bmesh
import os
import sys
import argparse
import json
import mathutils
from pathutils import Path
from typing import Dict, List, Tuple, Optional

# Clear default scene
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)

class BlenderModelProcessor:
    """Process 3D models in Blender for robotics simulation"""

    def __init__(self, input_file: str, output_dir: str, part_id: str):
        self.input_file = Path(input_file)
        self.output_dir = Path(output_dir)
        self.part_id = part_id

        self.output_dir.mkdir(parents=True, exist_ok=True)

        # File paths for generated assets
        self.paths = {
            'model_high': self.output_dir / 'model_high.glb',
            'model_medium': self.output_dir / 'model.glb',
            'model_low': self.output_dir / 'model_low.glb',
            'collision': self.output_dir / 'collision.glb',
            'thumbnail': self.output_dir / 'thumbnail.png',
            'icon': self.output_dir / 'icon.svg'
        }

    def process_model(self) -> Dict:
        """Main processing pipeline"""
        try:
            print(f"Processing model: {self.input_file}")

            # Import the model
            self.import_model()

            # Get the imported object
            obj = self.get_main_object()
            if not obj:
                raise RuntimeError("No object found after import")

            # Calculate dimensions and properties
            dimensions = self.calculate_dimensions(obj)

            # Generate LODs
            self.generate_lods(obj)

            # Generate collision mesh
            self.generate_collision_mesh(obj)

            # Render thumbnail and icon
            self.render_thumbnail(obj)
            self.render_icon(obj)

            # Export all variants
            self.export_all_variants()

            return {
                "status": "success",
                "dimensions": dimensions,
                "files_generated": [str(path) for path in self.paths.values() if path.exists()]
            }

        except Exception as e:
            print(f"Error processing model: {e}")
            return {
                "status": "error",
                "error": str(e),
                "files_generated": []
            }

    def import_model(self):
        """Import the 3D model based on file extension"""
        ext = self.input_file.suffix.lower()

        if ext in ['.obj']:
            bpy.ops.import_scene.obj(filepath=str(self.input_file))
        elif ext in ['.fbx']:
            bpy.ops.import_scene.fbx(filepath=str(self.input_file))
        elif ext in ['.gltf', '.glb']:
            bpy.ops.import_scene.gltf(filepath=str(self.input_file))
        elif ext in ['.dae']:
            bpy.ops.wm.collada_import(filepath=str(self.input_file))
        elif ext in ['.ply']:
            bpy.ops.import_mesh.ply(filepath=str(self.input_file))
        elif ext in ['.stl']:
            bpy.ops.import_mesh.stl(filepath=str(self.input_file))
        else:
            raise ValueError(f"Unsupported file format: {ext}")

    def get_main_object(self):
        """Get the main mesh object from the scene"""
        mesh_objects = [obj for obj in bpy.context.scene.objects if obj.type == 'MESH']

        if not mesh_objects:
            return None

        # Return the largest mesh object by vertex count
        return max(mesh_objects, key=lambda obj: len(obj.data.vertices))

    def calculate_dimensions(self, obj) -> Dict:
        """Calculate object dimensions and properties"""
        # Get bounding box
        bbox_corners = [obj.matrix_world @ mathutils.Vector(corner) for corner in obj.bound_box]

        min_x = min(corner.x for corner in bbox_corners)
        max_x = max(corner.x for corner in bbox_corners)
        min_y = min(corner.y for corner in bbox_corners)
        max_y = max(corner.y for corner in bbox_corners)
        min_z = min(corner.z for corner in bbox_corners)
        max_z = max(corner.z for corner in bbox_corners)

        dimensions = {
            "length": max_x - min_x,
            "width": max_y - min_y,
            "height": max_z - min_z,
            "bounding_box": {
                "min": [min_x, min_y, min_z],
                "max": [max_x, max_y, max_z]
            },
            "units": "meters",
            "volume": obj.data.calc_volume() if hasattr(obj.data, 'calc_volume') else 0.0,
            "vertex_count": len(obj.data.vertices),
            "face_count": len(obj.data.polygons)
        }

        print(f"Dimensions: {dimensions['length']:.3f} x {dimensions['width']:.3f} x {dimensions['height']:.3f}")

        return dimensions

    def generate_lods(self, obj):
        """Generate Level of Detail variants"""
        # Select and make active
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)

        # Create LOD variants with different decimation levels
        lod_configs = [
            ('high', 1.0),      # Original quality
            ('medium', 0.5),    # 50% polygons
            ('low', 0.25)       # 25% polygons
        ]

        original_name = obj.name

        for lod_name, decimate_ratio in lod_configs:
            # Duplicate object for LOD
            bpy.ops.object.duplicate()
            lod_obj = bpy.context.active_object
            lod_obj.name = f"{original_name}_{lod_name}"

            if lod_name != 'high':  # Don't decimate the high-quality version
                # Add decimation modifier
                modifier = lod_obj.modifiers.new(name="Decimate", type='DECIMATE')
                modifier.ratio = decimate_ratio
                modifier.use_collapse_triangulate = True

                # Apply modifier
                bpy.context.view_layer.objects.active = lod_obj
                bpy.ops.object.modifier_apply(modifier="Decimate")

            # Store LOD object reference
            setattr(self, f'lod_{lod_name}_obj', lod_obj)

            print(f"Generated {lod_name} LOD: {len(lod_obj.data.vertices)} vertices")

    def generate_collision_mesh(self, obj):
        """Generate simplified collision mesh"""
        # Duplicate object for collision
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        bpy.ops.object.duplicate()
        collision_obj = bpy.context.active_object
        collision_obj.name = f"{obj.name}_collision"

        # Simplify for collision - more aggressive decimation
        modifier = collision_obj.modifiers.new(name="Decimate", type='DECIMATE')
        modifier.ratio = 0.1  # Very low poly for collision
        modifier.use_collapse_triangulate = True

        # Apply modifier
        bpy.ops.object.modifier_apply(modifier="Decimate")

        # Optional: Convert to convex hull for better physics
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.convex_hull()
        bpy.ops.object.mode_set(mode='OBJECT')

        self.collision_obj = collision_obj
        print(f"Generated collision mesh: {len(collision_obj.data.vertices)} vertices")

    def setup_render_scene(self, obj):
        """Setup scene for rendering thumbnails"""
        # Set render engine
        bpy.context.scene.render.engine = 'CYCLES'
        bpy.context.scene.cycles.samples = 32  # Fast preview quality

        # Setup camera
        bpy.ops.object.camera_add()
        camera = bpy.context.active_object

        # Position camera to frame object
        bbox = obj.bound_box
        obj_center = obj.location
        obj_size = max(abs(bbox[6][i] - bbox[0][i]) for i in range(3))

        camera.location = (obj_center.x + obj_size * 2, obj_center.y - obj_size * 2, obj_center.z + obj_size)
        camera.rotation_euler = (1.1, 0, 0.785)  # 45-degree angle

        # Setup lighting
        bpy.ops.object.light_add(type='SUN')
        sun = bpy.context.active_object
        sun.data.energy = 3.0
        sun.location = (obj_size * 3, obj_size * 3, obj_size * 3)

        # Add fill light
        bpy.ops.object.light_add(type='AREA')
        area_light = bpy.context.active_object
        area_light.data.energy = 100.0
        area_light.location = (-obj_size * 2, obj_size * 2, obj_size)

        bpy.context.scene.camera = camera

    def render_thumbnail(self, obj):
        """Render thumbnail image"""
        self.setup_render_scene(obj)

        # Render settings
        scene = bpy.context.scene
        scene.render.resolution_x = 512
        scene.render.resolution_y = 512
        scene.render.filepath = str(self.paths['thumbnail'])
        scene.render.image_settings.file_format = 'PNG'

        # Render
        bpy.ops.render.render(write_still=True)
        print(f"GENERATED:{self.paths['thumbnail']}")

    def render_icon(self, obj):
        """Render icon (smaller, square format)"""
        # Reuse thumbnail setup but with different settings
        scene = bpy.context.scene
        scene.render.resolution_x = 128
        scene.render.resolution_y = 128
        scene.render.filepath = str(self.paths['icon']).replace('.svg', '.png')  # PNG for now

        # Render icon
        bpy.ops.render.render(write_still=True)

        # TODO: Convert PNG to SVG if needed
        # For now, just copy as PNG icon
        icon_png = str(self.paths['icon']).replace('.svg', '.png')
        print(f"GENERATED:{icon_png}")

    def export_all_variants(self):
        """Export all LOD and collision variants"""

        # Export high-quality model
        self.export_gltf(self.lod_high_obj, self.paths['model_high'])

        # Export medium-quality model
        self.export_gltf(self.lod_medium_obj, self.paths['model_medium'])

        # Export low-quality model
        self.export_gltf(self.lod_low_obj, self.paths['model_low'])

        # Export collision mesh
        self.export_gltf(self.collision_obj, self.paths['collision'])

    def export_gltf(self, obj, filepath: Path):
        """Export object as glTF file"""
        # Select only the target object
        bpy.ops.object.select_all(action='DESELECT')
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj

        # Export selected objects
        bpy.ops.export_scene.gltf(
            filepath=str(filepath),
            use_selection=True,
            export_format='GLB',
            export_materials='EXPORT',
            export_colors=True,
            export_cameras=False,
            export_lights=False
        )

        print(f"GENERATED:{filepath}")


def parse_args():
    """Parse command line arguments passed after --"""
    # Get arguments after '--'
    try:
        separator_idx = sys.argv.index('--')
        script_args = sys.argv[separator_idx + 1:]
    except ValueError:
        script_args = []

    parser = argparse.ArgumentParser()
    parser.add_argument('--input', required=True, help='Input 3D model file')
    parser.add_argument('--output', required=True, help='Output directory')
    parser.add_argument('--part-id', required=True, help='Part ID')

    return parser.parse_args(script_args)


def main():
    try:
        args = parse_args()

        processor = BlenderModelProcessor(
            input_file=args.input,
            output_dir=args.output,
            part_id=args.part_id
        )

        result = processor.process_model()

        if result["status"] == "success":
            print(f"SUCCESS: Processed {args.part_id}")
            print(f"Files generated: {len(result['files_generated'])}")
            for file_path in result['files_generated']:
                print(f"GENERATED:{file_path}")
        else:
            print(f"ERROR: {result['error']}")
            sys.exit(1)

    except Exception as e:
        print(f"SCRIPT ERROR: {e}")
        sys.exit(1)


if __name__ == "__main__":
    main()