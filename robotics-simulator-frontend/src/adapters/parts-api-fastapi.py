"""
Python/FastAPI Adapter for Robot Parts Library
Framework-agnostic REST API for serving robot parts manifest and metadata
"""

import json
import os
import shutil
import uuid
from datetime import datetime
from pathlib import Path
from typing import Dict, List, Optional, Union

import aiofiles
from fastapi import FastAPI, File, Form, HTTPException, Query, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field


class PartDimensions(BaseModel):
    length: Optional[float] = None
    width: Optional[float] = None
    height: Optional[float] = None
    diameter: Optional[float] = None


class PartPhysics(BaseModel):
    mass: float
    material: str
    friction: Optional[Dict[str, float]] = None
    restitution: Optional[float] = None


class PartEntry(BaseModel):
    part_id: str
    name: str
    type: str
    category: str
    tags: List[str] = []
    priority: int = 3
    source: str = "custom"
    license: str = "MIT"
    description: str
    model_url: str
    thumbnail_url: str
    icon_url: str
    metadata_url: str
    physics: Optional[PartPhysics] = None
    dimensions: Optional[PartDimensions] = None
    educational_level: List[str] = ["middle", "high"]


class PartsManifest(BaseModel):
    schema_version: str = "1.0.0"
    generated_at: str
    manifest_version: str = "1.0.0"
    total_parts: int
    categories: List[str]
    parts: List[PartEntry]


class MountPoint(BaseModel):
    id: str
    name: str
    type: str
    position: List[float]
    orientation: List[float]
    transform_matrix: List[List[float]]
    connector_type: str


class PartMetadata(BaseModel):
    schema_version: str = "1.0.0"
    part_id: str
    name: str
    type: str
    category: str
    description: str
    created_at: str
    updated_at: str
    physics: Optional[Dict] = None
    dimensions: Optional[Dict] = None
    mount_points: List[MountPoint] = []
    educational: Optional[Dict] = None
    programming: Optional[Dict] = None
    compatibility: Optional[Dict] = None


class SearchQuery(BaseModel):
    category: Optional[str] = None
    tags: Optional[Union[str, List[str]]] = None
    text: Optional[str] = None
    educational_level: Optional[str] = None
    priority: Optional[int] = None


class RobotPartsService:
    def __init__(self, parts_dir: str = "./public/assets/parts", upload_dir: str = "./uploads"):
        self.parts_dir = Path(parts_dir)
        self.manifest_path = self.parts_dir / "parts-manifest.json"
        self.upload_dir = Path(upload_dir)
        self.upload_dir.mkdir(exist_ok=True)
        self.parts_dir.mkdir(exist_ok=True, parents=True)

    async def get_parts_manifest(self) -> PartsManifest:
        """Load and return the parts manifest"""
        try:
            if not self.manifest_path.exists():
                # Create empty manifest if it doesn't exist
                empty_manifest = PartsManifest(
                    generated_at=datetime.utcnow().isoformat(),
                    total_parts=0,
                    categories=[],
                    parts=[]
                )
                await self._save_manifest(empty_manifest)
                return empty_manifest

            async with aiofiles.open(self.manifest_path, 'r') as f:
                content = await f.read()
                data = json.loads(content)
                return PartsManifest(**data)
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Failed to load parts manifest: {str(e)}")

    async def get_part_metadata(self, part_id: str) -> PartMetadata:
        """Get metadata for a specific part"""
        manifest = await self.get_parts_manifest()
        part = next((p for p in manifest.parts if p.part_id == part_id), None)

        if not part:
            raise HTTPException(status_code=404, detail=f"Part not found: {part_id}")

        metadata_path = self.parts_dir / part_id / "metadata.json"

        try:
            async with aiofiles.open(metadata_path, 'r') as f:
                content = await f.read()
                data = json.loads(content)
                return PartMetadata(**data)
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Failed to load metadata for part {part_id}: {str(e)}")

    async def search_parts(self, query: SearchQuery) -> PartsManifest:
        """Search parts with filtering"""
        manifest = await self.get_parts_manifest()
        filtered_parts = manifest.parts

        if query.category:
            filtered_parts = [p for p in filtered_parts if p.category == query.category]

        if query.tags:
            search_tags = query.tags if isinstance(query.tags, list) else [query.tags]
            filtered_parts = [p for p in filtered_parts if any(tag in p.tags for tag in search_tags)]

        if query.text:
            search_text = query.text.lower()
            filtered_parts = [
                p for p in filtered_parts
                if (search_text in p.name.lower() or
                    search_text in p.description.lower() or
                    any(search_text in tag.lower() for tag in p.tags))
            ]

        if query.educational_level:
            filtered_parts = [p for p in filtered_parts if query.educational_level in p.educational_level]

        if query.priority:
            filtered_parts = [p for p in filtered_parts if p.priority <= query.priority]

        return PartsManifest(
            schema_version=manifest.schema_version,
            generated_at=manifest.generated_at,
            manifest_version=manifest.manifest_version,
            total_parts=len(filtered_parts),
            categories=manifest.categories,
            parts=filtered_parts
        )

    async def add_part(self, part_data: Dict, files: Dict[str, UploadFile]) -> PartEntry:
        """Add a new part to the library"""
        part_id = part_data.get("part_id", str(uuid.uuid4()))
        part_dir = self.parts_dir / part_id
        part_dir.mkdir(exist_ok=True)

        # Create metadata
        metadata = PartMetadata(
            part_id=part_id,
            created_at=datetime.utcnow().isoformat(),
            updated_at=datetime.utcnow().isoformat(),
            **part_data
        )

        # Save metadata
        metadata_path = part_dir / "metadata.json"
        async with aiofiles.open(metadata_path, 'w') as f:
            await f.write(metadata.json(indent=2))

        # Save uploaded files
        if "model" in files:
            await self._save_upload_file(files["model"], part_dir / "model.glb")
        if "thumbnail" in files:
            await self._save_upload_file(files["thumbnail"], part_dir / "thumbnail.png")
        if "icon" in files:
            await self._save_upload_file(files["icon"], part_dir / "icon.svg")

        # Update manifest
        manifest = await self.get_parts_manifest()
        new_part = PartEntry(
            part_id=part_id,
            name=part_data["name"],
            type=part_data["type"],
            category=part_data["category"],
            tags=part_data.get("tags", []),
            priority=part_data.get("priority", 3),
            source=part_data.get("source", "custom"),
            license=part_data.get("license", "MIT"),
            description=part_data["description"],
            model_url=f"/assets/parts/{part_id}/model.glb",
            thumbnail_url=f"/assets/parts/{part_id}/thumbnail.png",
            icon_url=f"/assets/parts/{part_id}/icon.svg",
            metadata_url=f"/assets/parts/{part_id}/metadata.json",
            physics=part_data.get("physics"),
            dimensions=part_data.get("dimensions"),
            educational_level=part_data.get("educational_level", ["middle", "high"])
        )

        manifest.parts.append(new_part)
        manifest.total_parts = len(manifest.parts)
        manifest.generated_at = datetime.utcnow().isoformat()

        # Update categories
        categories = set(manifest.categories)
        categories.add(new_part.category)
        manifest.categories = list(categories)

        await self._save_manifest(manifest)
        return new_part

    async def update_part(self, part_id: str, updates: Dict) -> PartMetadata:
        """Update an existing part"""
        # Load existing metadata
        existing_metadata = await self.get_part_metadata(part_id)

        # Apply updates
        update_data = existing_metadata.dict()
        update_data.update(updates)
        update_data["updated_at"] = datetime.utcnow().isoformat()

        updated_metadata = PartMetadata(**update_data)

        # Save updated metadata
        metadata_path = self.parts_dir / part_id / "metadata.json"
        async with aiofiles.open(metadata_path, 'w') as f:
            await f.write(updated_metadata.json(indent=2))

        # Update manifest entry
        manifest = await self.get_parts_manifest()
        for i, part in enumerate(manifest.parts):
            if part.part_id == part_id:
                # Update relevant fields in manifest
                for key, value in updates.items():
                    if hasattr(part, key):
                        setattr(part, key, value)
                break

        manifest.generated_at = datetime.utcnow().isoformat()
        await self._save_manifest(manifest)

        return updated_metadata

    async def delete_part(self, part_id: str) -> Dict[str, str]:
        """Delete a part from the library"""
        part_dir = self.parts_dir / part_id

        if part_dir.exists():
            shutil.rmtree(part_dir)

        # Update manifest
        manifest = await self.get_parts_manifest()
        manifest.parts = [p for p in manifest.parts if p.part_id != part_id]
        manifest.total_parts = len(manifest.parts)
        manifest.generated_at = datetime.utcnow().isoformat()

        await self._save_manifest(manifest)
        return {"success": True, "deleted_part_id": part_id}

    async def _save_manifest(self, manifest: PartsManifest):
        """Save manifest to file"""
        async with aiofiles.open(self.manifest_path, 'w') as f:
            await f.write(manifest.json(indent=2))

    async def _save_upload_file(self, file: UploadFile, destination: Path):
        """Save uploaded file to destination"""
        async with aiofiles.open(destination, 'wb') as f:
            content = await file.read()
            await f.write(content)


class ConnectionManager:
    """WebSocket connection manager for real-time updates"""

    def __init__(self):
        self.active_connections: List[WebSocket] = []
        self.part_subscriptions: Dict[str, List[WebSocket]] = {}

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)
        # Remove from part subscriptions
        for part_id, connections in self.part_subscriptions.items():
            if websocket in connections:
                connections.remove(websocket)

    async def subscribe_to_part(self, websocket: WebSocket, part_id: str):
        if part_id not in self.part_subscriptions:
            self.part_subscriptions[part_id] = []
        if websocket not in self.part_subscriptions[part_id]:
            self.part_subscriptions[part_id].append(websocket)

    async def broadcast(self, message: dict):
        for connection in self.active_connections:
            try:
                await connection.send_json(message)
            except:
                self.disconnect(connection)

    async def send_to_part_subscribers(self, part_id: str, message: dict):
        if part_id in self.part_subscriptions:
            for connection in self.part_subscriptions[part_id]:
                try:
                    await connection.send_json(message)
                except:
                    self.disconnect(connection)


def create_parts_app(parts_dir: str = "./public/assets/parts", upload_dir: str = "./uploads") -> FastAPI:
    """Create FastAPI app with parts routes"""

    app = FastAPI(title="Robot Parts Library API", version="1.0.0")
    parts_service = RobotPartsService(parts_dir, upload_dir)
    connection_manager = ConnectionManager()

    # Serve static files
    app.mount("/assets", StaticFiles(directory="public/assets"), name="assets")

    # REST API Routes
    @app.get("/api/parts", response_model=PartsManifest)
    async def get_parts(
        category: Optional[str] = Query(None),
        tags: Optional[str] = Query(None),
        text: Optional[str] = Query(None),
        educational_level: Optional[str] = Query(None),
        priority: Optional[int] = Query(None)
    ):
        """Get parts manifest with optional filtering"""
        query = SearchQuery(
            category=category,
            tags=tags.split(',') if tags else None,
            text=text,
            educational_level=educational_level,
            priority=priority
        )
        return await parts_service.search_parts(query)

    @app.get("/api/parts/{part_id}", response_model=PartMetadata)
    async def get_part(part_id: str):
        """Get specific part metadata"""
        return await parts_service.get_part_metadata(part_id)

    @app.post("/api/parts", response_model=PartEntry)
    async def add_part(
        metadata: str = Form(...),
        model: Optional[UploadFile] = File(None),
        thumbnail: Optional[UploadFile] = File(None),
        icon: Optional[UploadFile] = File(None)
    ):
        """Add new part"""
        try:
            part_data = json.loads(metadata)
        except json.JSONDecodeError:
            raise HTTPException(status_code=400, detail="Invalid JSON in metadata")

        files = {}
        if model:
            files["model"] = model
        if thumbnail:
            files["thumbnail"] = thumbnail
        if icon:
            files["icon"] = icon

        new_part = await parts_service.add_part(part_data, files)

        # Broadcast update
        await connection_manager.broadcast({
            "type": "parts:added",
            "data": new_part.dict()
        })

        return new_part

    @app.put("/api/parts/{part_id}", response_model=PartMetadata)
    async def update_part(part_id: str, updates: dict):
        """Update existing part"""
        updated_part = await parts_service.update_part(part_id, updates)

        # Notify subscribers
        await connection_manager.send_to_part_subscribers(part_id, {
            "type": "parts:updated",
            "data": updated_part.dict()
        })

        return updated_part

    @app.delete("/api/parts/{part_id}")
    async def delete_part(part_id: str):
        """Delete part"""
        result = await parts_service.delete_part(part_id)

        # Broadcast update
        await connection_manager.broadcast({
            "type": "parts:deleted",
            "data": {"part_id": part_id}
        })

        return result

    @app.get("/api/parts/meta/categories")
    async def get_categories():
        """Get available categories"""
        manifest = await parts_service.get_parts_manifest()
        categories = list(set(part.category for part in manifest.parts))
        return {"categories": categories}

    @app.get("/api/parts/meta/tags")
    async def get_tags():
        """Get available tags"""
        manifest = await parts_service.get_parts_manifest()
        tags = list(set(tag for part in manifest.parts for tag in part.tags))
        return {"tags": tags}

    # WebSocket endpoint
    @app.websocket("/ws/parts")
    async def websocket_endpoint(websocket: WebSocket):
        await connection_manager.connect(websocket)

        # Send initial manifest
        try:
            manifest = await parts_service.get_parts_manifest()
            await websocket.send_json({
                "type": "parts:manifest",
                "data": manifest.dict()
            })
        except Exception as e:
            await websocket.send_json({
                "type": "parts:error",
                "data": {"error": str(e)}
            })

        try:
            while True:
                message = await websocket.receive_json()

                if message.get("type") == "parts:subscribe":
                    part_id = message.get("part_id")
                    if part_id:
                        await connection_manager.subscribe_to_part(websocket, part_id)

        except WebSocketDisconnect:
            connection_manager.disconnect(websocket)

    return app


# Example usage
if __name__ == "__main__":
    import uvicorn

    app = create_parts_app(
        parts_dir="./public/assets/parts",
        upload_dir="./uploads"
    )

    uvicorn.run(app, host="0.0.0.0", port=8000)

"""
Usage Example:

# Install dependencies
pip install fastapi uvicorn aiofiles python-multipart

# Run the server
python parts-api-fastapi.py

# Or use uvicorn directly
uvicorn parts-api-fastapi:app --host 0.0.0.0 --port 8000 --reload

# API endpoints will be available at:
# GET  /api/parts - List parts with filtering
# GET  /api/parts/{id} - Get part metadata
# POST /api/parts - Add new part
# PUT  /api/parts/{id} - Update part
# DELETE /api/parts/{id} - Delete part
# GET  /api/parts/meta/categories - Get categories
# GET  /api/parts/meta/tags - Get tags
# WS   /ws/parts - WebSocket for real-time updates

# Interactive API docs at: http://localhost:8000/docs
"""