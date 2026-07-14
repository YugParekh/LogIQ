require('dotenv').config();

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const analyzeRoutes = require('./routes/analyze');
const configRoutes = require('./routes/config');
const samplesRoutes = require('./routes/samples');
const chatRoutes = require('./routes/chat');
const errorHandler = require('./middleware/errorHandler');

const app = express();
const PORT = process.env.PORT || 3001;

// Security middleware
app.use(helmet());

// CORS
app.use(cors());

// Logging
app.use(morgan('dev'));

// Body parsing
app.use(express.json({ limit: '10mb' }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later.' },
});
app.use(limiter);

// Routes
app.use('/api/analyze', analyzeRoutes);
app.use('/api', configRoutes);
app.use('/api/samples', samplesRoutes);
app.use('/api/chat', chatRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

// Error handler
app.use(errorHandler);

const http = require('http');
const { Server: SocketIO } = require('socket.io');

const server = http.createServer(app);
const io = new SocketIO(server, { cors: { origin: '*' } });

io.on('connection', (socket) => {
  console.log('WebSocket client connected:', socket.id);

  // Client can send a "stream-logs" event with { source: 'demo' | url }
  socket.on('stream-logs', (data) => {
    const { source } = data || {};
    console.log(`Live stream requested: ${source}`);

    // Demo mode — simulate streaming log lines
    if (!source || source === 'demo') {
      const demoLines = [
        { level: 'info', text: '[nginx] 200 GET /api/health — 2ms' },
        { level: 'info', text: '[nginx] 200 POST /api/analyze — 145ms' },
        { level: 'warn', text: '[postgres] WARNING: connection pool at 80% capacity' },
        { level: 'info', text: '[auth-service] Token validated for user api_service' },
        { level: 'error', text: '[postgres] ERROR: remaining connection slots reserved for superuser' },
        { level: 'info', text: '[nginx] 200 GET /api/health — 1ms' },
        { level: 'warn', text: '[k8s] Pod auth-service-7b4d6 restarting: backoff 10s' },
        { level: 'info', text: '[nginx] 201 POST /api/chat — 320ms' },
        { level: 'error', text: '[auth-service] FATAL: database connection timeout after 30000ms' },
        { level: 'info', text: '[k8s] Readiness probe failed: connection refused on :8080/health' },
        { level: 'success', text: '[deploy] Rollout restart triggered for auth-service' },
        { level: 'info', text: '[postgres] Connection pool reset — 45 active slots' },
        { level: 'info', text: '[nginx] 200 GET /static/bundle.js — 5ms' },
        { level: 'warn', text: '[k8s] Memory usage at 78% for pod auth-service-7b4d6' },
        { level: 'info', text: '[auth-service] Service healthy — accepting connections' },
      ];

      let idx = 0;
      const interval = setInterval(() => {
        if (idx >= demoLines.length) idx = 0;
        socket.emit('log-line', {
          ...demoLines[idx],
          timestamp: new Date().toISOString(),
          source: 'demo-cluster',
        });
        idx++;
      }, 1500 + Math.random() * 2000);

      socket.on('stop-stream', () => {
        clearInterval(interval);
        socket.emit('stream-stopped');
      });

      socket.on('disconnect', () => clearInterval(interval));
      socket.emit('stream-started', { source: 'demo', linesPerSec: '~0.5' });
    }
  });

  socket.on('disconnect', () => {
    console.log('WebSocket client disconnected:', socket.id);
  });
});

server.listen(PORT, () => {
  console.log(`AI DevOps Copilot backend running on port ${PORT}`);
});

module.exports = { app, server, io };
