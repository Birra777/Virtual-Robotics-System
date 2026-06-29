/**
 * Node.js/Express Adapter for Robot Parts Library
 * Framework-agnostic REST API for serving robot parts manifest and metadata
 */

const express = require('express');
const fs = require('fs').promises;
const path = require('path');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');

class RobotPartsService {
  constructor(options = {}) {
    this.partsDir = options.partsDir || path.join(__dirname, '../public/assets/parts');
    this.manifestPath = path.join(this.partsDir, 'parts-manifest.json');
    this.uploadDir = options.uploadDir || path.join(this.partsDir, 'uploads');
    this.maxFileSize = options.maxFileSize || 50 * 1024 * 1024; // 50MB
  }

  // Load parts manifest
  async getPartsManifest() {
    try {
      const manifestData = await fs.readFile(this.manifestPath, 'utf8');
      return JSON.parse(manifestData);
    } catch (error) {
      throw new Error(`Failed to load parts manifest: ${error.message}`);
    }
  }

  // Get specific part metadata
  async getPartMetadata(partId) {
    const manifest = await this.getPartsManifest();
    const part = manifest.parts.find(p => p.part_id === partId);

    if (!part) {
      throw new Error(`Part not found: ${partId}`);
    }

    try {
      const metadataPath = path.join(this.partsDir, partId, 'metadata.json');
      const metadataData = await fs.readFile(metadataPath, 'utf8');
      return JSON.parse(metadataData);
    } catch (error) {
      throw new Error(`Failed to load metadata for part ${partId}: ${error.message}`);
    }
  }

  // Search parts by category, tags, or text
  async searchParts(query = {}) {
    const manifest = await this.getPartsManifest();
    let filteredParts = manifest.parts;

    if (query.category) {
      filteredParts = filteredParts.filter(part =>
        part.category === query.category
      );
    }

    if (query.tags) {
      const searchTags = Array.isArray(query.tags) ? query.tags : [query.tags];
      filteredParts = filteredParts.filter(part =>
        searchTags.some(tag => part.tags.includes(tag))
      );
    }

    if (query.text) {
      const searchText = query.text.toLowerCase();
      filteredParts = filteredParts.filter(part =>
        part.name.toLowerCase().includes(searchText) ||
        part.description.toLowerCase().includes(searchText) ||
        part.tags.some(tag => tag.toLowerCase().includes(searchText))
      );
    }

    if (query.educational_level) {
      filteredParts = filteredParts.filter(part =>
        part.educational_level.includes(query.educational_level)
      );
    }

    if (query.priority) {
      filteredParts = filteredParts.filter(part =>
        part.priority <= parseInt(query.priority)
      );
    }

    return {
      ...manifest,
      parts: filteredParts,
      total_parts: filteredParts.length,
      query_applied: query
    };
  }

  // Add new part to the library
  async addPart(partData, files = {}) {
    const partId = partData.part_id || uuidv4();
    const partDir = path.join(this.partsDir, partId);

    // Create part directory
    await fs.mkdir(partDir, { recursive: true });

    // Save metadata
    const metadata = {
      ...partData,
      part_id: partId,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      schema_version: "1.0.0"
    };

    await fs.writeFile(
      path.join(partDir, 'metadata.json'),
      JSON.stringify(metadata, null, 2)
    );

    // Save uploaded files
    if (files.model) {
      await fs.copyFile(files.model.path, path.join(partDir, 'model.glb'));
    }
    if (files.thumbnail) {
      await fs.copyFile(files.thumbnail.path, path.join(partDir, 'thumbnail.png'));
    }
    if (files.icon) {
      await fs.copyFile(files.icon.path, path.join(partDir, 'icon.svg'));
    }

    // Update manifest
    const manifest = await this.getPartsManifest();
    const newPartEntry = {
      part_id: partId,
      name: partData.name,
      type: partData.type,
      category: partData.category,
      tags: partData.tags || [],
      priority: partData.priority || 3,
      source: partData.source || 'custom',
      license: partData.license || 'MIT',
      description: partData.description,
      model_url: `/assets/parts/${partId}/model.glb`,
      thumbnail_url: `/assets/parts/${partId}/thumbnail.png`,
      icon_url: `/assets/parts/${partId}/icon.svg`,
      metadata_url: `/assets/parts/${partId}/metadata.json`,
      physics: partData.physics || {},
      dimensions: partData.dimensions || {},
      educational_level: partData.educational_level || ['middle', 'high']
    };

    manifest.parts.push(newPartEntry);
    manifest.total_parts = manifest.parts.length;
    manifest.generated_at = new Date().toISOString();

    await fs.writeFile(this.manifestPath, JSON.stringify(manifest, null, 2));

    return newPartEntry;
  }

  // Update existing part
  async updatePart(partId, updates) {
    const partDir = path.join(this.partsDir, partId);
    const metadataPath = path.join(partDir, 'metadata.json');

    // Load existing metadata
    const existingMetadata = await this.getPartMetadata(partId);

    // Merge updates
    const updatedMetadata = {
      ...existingMetadata,
      ...updates,
      part_id: partId, // Ensure ID doesn't change
      updated_at: new Date().toISOString()
    };

    // Save updated metadata
    await fs.writeFile(metadataPath, JSON.stringify(updatedMetadata, null, 2));

    // Update manifest entry
    const manifest = await this.getPartsManifest();
    const partIndex = manifest.parts.findIndex(p => p.part_id === partId);

    if (partIndex !== -1) {
      manifest.parts[partIndex] = {
        ...manifest.parts[partIndex],
        ...updates,
        part_id: partId
      };
      manifest.generated_at = new Date().toISOString();

      await fs.writeFile(this.manifestPath, JSON.stringify(manifest, null, 2));
    }

    return updatedMetadata;
  }

  // Delete part
  async deletePart(partId) {
    const partDir = path.join(this.partsDir, partId);

    // Remove part directory
    await fs.rmdir(partDir, { recursive: true });

    // Update manifest
    const manifest = await this.getPartsManifest();
    manifest.parts = manifest.parts.filter(p => p.part_id !== partId);
    manifest.total_parts = manifest.parts.length;
    manifest.generated_at = new Date().toISOString();

    await fs.writeFile(this.manifestPath, JSON.stringify(manifest, null, 2));

    return { success: true, deleted_part_id: partId };
  }
}

// Express route handlers
function createPartsRouter(partsService) {
  const router = express.Router();

  // Configure multer for file uploads
  const upload = multer({
    dest: partsService.uploadDir,
    limits: { fileSize: partsService.maxFileSize },
    fileFilter: (req, file, cb) => {
      const allowedTypes = {
        'model': ['.glb', '.gltf'],
        'thumbnail': ['.png', '.jpg', '.jpeg'],
        'icon': ['.svg', '.png']
      };

      const ext = path.extname(file.originalname).toLowerCase();
      const fieldAllowed = allowedTypes[file.fieldname];

      if (fieldAllowed && fieldAllowed.includes(ext)) {
        cb(null, true);
      } else {
        cb(new Error(`Invalid file type for ${file.fieldname}: ${ext}`));
      }
    }
  });

  // GET /api/parts - Get parts manifest with optional filtering
  router.get('/', async (req, res) => {
    try {
      const result = await partsService.searchParts(req.query);
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // GET /api/parts/:id - Get specific part metadata
  router.get('/:id', async (req, res) => {
    try {
      const metadata = await partsService.getPartMetadata(req.params.id);
      res.json(metadata);
    } catch (error) {
      if (error.message.includes('Part not found')) {
        res.status(404).json({ error: error.message });
      } else {
        res.status(500).json({ error: error.message });
      }
    }
  });

  // POST /api/parts - Add new part
  router.post('/', upload.fields([
    { name: 'model', maxCount: 1 },
    { name: 'thumbnail', maxCount: 1 },
    { name: 'icon', maxCount: 1 }
  ]), async (req, res) => {
    try {
      const partData = JSON.parse(req.body.metadata || '{}');
      const newPart = await partsService.addPart(partData, req.files);
      res.status(201).json(newPart);
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });

  // PUT /api/parts/:id - Update existing part
  router.put('/:id', async (req, res) => {
    try {
      const updates = req.body;
      const updatedPart = await partsService.updatePart(req.params.id, updates);
      res.json(updatedPart);
    } catch (error) {
      if (error.message.includes('Part not found')) {
        res.status(404).json({ error: error.message });
      } else {
        res.status(400).json({ error: error.message });
      }
    }
  });

  // DELETE /api/parts/:id - Delete part
  router.delete('/:id', async (req, res) => {
    try {
      const result = await partsService.deletePart(req.params.id);
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // GET /api/parts/categories - Get available categories
  router.get('/meta/categories', async (req, res) => {
    try {
      const manifest = await partsService.getPartsManifest();
      const categories = [...new Set(manifest.parts.map(part => part.category))];
      res.json({ categories });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // GET /api/parts/tags - Get available tags
  router.get('/meta/tags', async (req, res) => {
    try {
      const manifest = await partsService.getPartsManifest();
      const tags = [...new Set(manifest.parts.flatMap(part => part.tags))];
      res.json({ tags });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  return router;
}

// WebSocket events for live updates
function setupPartsWebSocket(io, partsService) {
  io.on('connection', (socket) => {
    console.log('Parts API client connected');

    // Send initial manifest
    partsService.getPartsManifest()
      .then(manifest => {
        socket.emit('parts:manifest', manifest);
      })
      .catch(error => {
        socket.emit('parts:error', { error: error.message });
      });

    // Handle part subscription
    socket.on('parts:subscribe', (partId) => {
      socket.join(`part:${partId}`);
    });

    socket.on('parts:unsubscribe', (partId) => {
      socket.leave(`part:${partId}`);
    });

    socket.on('disconnect', () => {
      console.log('Parts API client disconnected');
    });
  });

  // Broadcast part updates
  const originalAddPart = partsService.addPart.bind(partsService);
  partsService.addPart = async (...args) => {
    const result = await originalAddPart(...args);
    io.emit('parts:added', result);
    return result;
  };

  const originalUpdatePart = partsService.updatePart.bind(partsService);
  partsService.updatePart = async (partId, ...args) => {
    const result = await originalUpdatePart(partId, ...args);
    io.to(`part:${partId}`).emit('parts:updated', result);
    return result;
  };

  const originalDeletePart = partsService.deletePart.bind(partsService);
  partsService.deletePart = async (partId, ...args) => {
    const result = await originalDeletePart(partId, ...args);
    io.emit('parts:deleted', { part_id: partId });
    return result;
  };
}

// Example Express app setup
function createPartsApp(options = {}) {
  const app = express();
  const partsService = new RobotPartsService(options);

  app.use(express.json());
  app.use(express.static('public'));
  app.use('/api/parts', createPartsRouter(partsService));

  return { app, partsService };
}

module.exports = {
  RobotPartsService,
  createPartsRouter,
  setupPartsWebSocket,
  createPartsApp
};

/* Usage Example:
const { createPartsApp } = require('./parts-api-nodejs');
const { createServer } = require('http');
const { Server } = require('socket.io');

const { app, partsService } = createPartsApp({
  partsDir: './public/assets/parts',
  uploadDir: './uploads',
  maxFileSize: 50 * 1024 * 1024
});

const server = createServer(app);
const io = new Server(server);

setupPartsWebSocket(io, partsService);

server.listen(3000, () => {
  console.log('Robot Parts API server running on port 3000');
});
*/