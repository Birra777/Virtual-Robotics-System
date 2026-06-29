const http = require('http');
const url = require('url');
const PORT = 8081;

// Mock session storage
let sessions = {};
let sessionCounter = 1;

// Mock robot data
const mockRobots = [
  {
    id: 'robot1',
    name: 'Default Robot',
    position: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0 }
  }
];

// Mock world data
const mockWorld = {
  id: 'default_world',
  name: 'Default Testing World',
  objects: []
};

// Helper functions
function setCORSHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

function sendJSON(res, data, statusCode = 200) {
  setCORSHeaders(res);
  res.setHeader('Content-Type', 'application/json');
  res.statusCode = statusCode;
  res.end(JSON.stringify(data));
}

function parseBody(req, callback) {
  let body = '';
  req.on('data', chunk => {
    body += chunk.toString();
  });
  req.on('end', () => {
    try {
      const parsedBody = body ? JSON.parse(body) : {};
      callback(null, parsedBody);
    } catch (error) {
      callback(error, null);
    }
  });
}

// Create HTTP server
const server = http.createServer((req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const method = req.method;
  const pathname = parsedUrl.pathname;

  console.log(`${method} ${pathname}`);

  // Handle CORS preflight
  if (method === 'OPTIONS') {
    setCORSHeaders(res);
    res.statusCode = 200;
    res.end();
    return;
  }

  // Route handling
  if (method === 'POST' && pathname === '/api/v1/sessions') {
    // Start Session
    parseBody(req, (err, body) => {
      if (err) {
        return sendJSON(res, { error: 'Invalid JSON' }, 400);
      }

      console.log('Creating session with body:', body);

      const sessionId = `session_${sessionCounter++}`;
      const session = {
        session_id: sessionId,
        active: true,
        robots: mockRobots,
        world: mockWorld,
        sim_time_ns: 0,
        fps: 60,
        created_at: new Date().toISOString()
      };

      sessions[sessionId] = session;

      sendJSON(res, {
        session_id: sessionId,
        status: 'started',
        robots: mockRobots,
        world: mockWorld
      });
    });
  }
  else if (method === 'GET' && pathname.match(/^\/api\/v1\/sessions\/(.+)\/status$/)) {
    // Get Session Status
    const sessionId = pathname.match(/^\/api\/v1\/sessions\/(.+)\/status$/)[1];
    const session = sessions[sessionId];

    if (!session) {
      return sendJSON(res, { error: 'Session not found' }, 404);
    }

    sendJSON(res, {
      session_id: sessionId,
      active: session.active,
      sim_time_ns: session.sim_time_ns,
      fps: session.fps,
      robots: session.robots,
      world: session.world
    });
  }
  else if (method === 'DELETE' && pathname.match(/^\/api\/v1\/sessions\/(.+)$/)) {
    // Stop Session
    const sessionId = pathname.match(/^\/api\/v1\/sessions\/(.+)$/)[1];

    if (sessions[sessionId]) {
      sessions[sessionId].active = false;
      delete sessions[sessionId];
    }

    sendJSON(res, { status: 'stopped' });
  }
  else if (method === 'POST' && pathname.match(/^\/api\/v1\/sessions\/(.+)\/robots\/(.+)\/control$/)) {
    // Control Robot
    const matches = pathname.match(/^\/api\/v1\/sessions\/(.+)\/robots\/(.+)\/control$/);
    const sessionId = matches[1];
    const robotId = matches[2];

    parseBody(req, (err, body) => {
      if (err) {
        return sendJSON(res, { error: 'Invalid JSON' }, 400);
      }

      console.log(`Controlling robot ${robotId} in session ${sessionId}:`, body.actuators);
      sendJSON(res, { status: 'executed' });
    });
  }
  else if (method === 'GET' && pathname.match(/^\/api\/v1\/sessions\/(.+)\/state$/)) {
    // Get Simulation State
    const sessionId = pathname.match(/^\/api\/v1\/sessions\/(.+)\/state$/)[1];
    const session = sessions[sessionId];

    if (!session) {
      return sendJSON(res, { error: 'Session not found' }, 404);
    }

    sendJSON(res, {
      session_id: sessionId,
      sim_time_ns: session.sim_time_ns,
      physics_states: session.robots.map(robot => ({
        object_id: robot.id,
        object_type: 'robot',
        transform: {
          position: robot.position,
          rotation: robot.rotation
        }
      }))
    });
  }
  else if (method === 'GET' && pathname.match(/^\/api\/v1\/sessions\/(.+)\/sensors$/)) {
    // Get Sensor Data
    const sessionId = pathname.match(/^\/api\/v1\/sessions\/(.+)\/sensors$/)[1];

    sendJSON(res, [
      {
        robot_id: 'robot1',
        sensor_type: 'ultrasonic',
        timestamp_ns: Date.now() * 1000000,
        data: { distance: Math.random() * 100 }
      }
    ]);
  }
  else if (method === 'POST' && pathname === '/api/v1/step') {
    // Step Simulation
    parseBody(req, (err, body) => {
      if (err) {
        return sendJSON(res, { error: 'Invalid JSON' }, 400);
      }

      const { session_id, step_ms } = body;

      if (sessions[session_id]) {
        sessions[session_id].sim_time_ns += (step_ms || 16) * 1000000; // Convert ms to ns
      }

      sendJSON(res, { status: 'stepped' });
    });
  }
  else if (method === 'GET' && pathname === '/health') {
    // Health Check
    sendJSON(res, { status: 'healthy', timestamp: new Date().toISOString() });
  }
  else {
    // 404 - Not Found
    console.log(`Unknown endpoint: ${method} ${pathname}`);
    sendJSON(res, { error: 'Endpoint not found', method, url: pathname }, 404);
  }
});

server.listen(PORT, () => {
  console.log(`🚀 Mock Backend Server running on http://localhost:${PORT}`);
  console.log(`📊 Available endpoints:`);
  console.log(`   POST /api/v1/sessions - Start session`);
  console.log(`   GET  /api/v1/sessions/:id/status - Get session status`);
  console.log(`   DELETE /api/v1/sessions/:id - Stop session`);
  console.log(`   GET  /health - Health check`);
});