require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { createServer } = require('http');
const { Server } = require('socket.io');

const ticketsRouter = require('./routes/tickets');
const aiRouter = require('./routes/ai');
const authRouter = require('./routes/auth');
const logsRouter = require('./routes/logs');
const templatesRouter = require('./routes/templates');
const ordersRouter = require('./routes/orders');
const citiesRouter = require('./routes/cities');
const brandsRouter = require('./routes/brands');
const rolesRouter = require('./routes/roles');
const { router: webhookRouter, setIO: setWebhookIO } = require('./routes/webhook');
const { setupSocket } = require('./socket/chat');
const { seedDefaultAdmin } = require('./db/users');
const { apiLimiter } = require('./middleware/rateLimiter');
const { requestLogger, info } = require('./middleware/logger');

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: { origin: '*' }
});

// ===== SECURITY =====
app.use(helmet({
  contentSecurityPolicy: false,  // Allow inline scripts in HTML pages
  crossOriginEmbedderPolicy: false
}));
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// ===== RATE LIMITING =====
app.use('/api/', apiLimiter);

// ===== LOGGING =====
app.use(requestLogger);

// Serve static files (frontend)
app.use(express.static(path.join(__dirname, '../public')));

// API Routes
app.use('/api/auth', authRouter);
app.use('/api/tickets', ticketsRouter);
app.use('/api/ai', aiRouter);
app.use('/api/logs', logsRouter);
app.use('/api/templates', templatesRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/cities', citiesRouter);
app.use('/api/brands', brandsRouter);
app.use('/api/roles', rolesRouter);
app.use('/api/webhook', webhookRouter);

// Health check
app.get('/', (req, res) => {
  res.json({ 
    status: 'AlShrouq Support System is running!',
    version: '3.0.0',
    endpoints: {
      auth_login: 'POST /api/auth/login',
      auth_me: 'GET /api/auth/me',
      auth_users: 'GET /api/auth/users',
      tickets: '/api/tickets',
      ai_chat: 'POST /api/ai/chat',
      categories: '/api/ai/categories/:ticket_type',
      stats: '/api/tickets/stats/summary',
      logs: '/api/logs'
    },
    pages: {
      login: '/login.html',
      dashboard: '/dashboard.html',
      admin: '/admin.html',
      restaurant_chat: '/restaurant.html',
      driver_chat: '/driver.html'
    }
  });
});

// Socket.io real-time chat
setupSocket(io);

// Pass io to webhook route for real-time broadcasting
setWebhookIO(io);

// Seed default admin user
seedDefaultAdmin();

const PORT = process.env.PORT || 3000;
httpServer.listen(PORT, () => {
  info('server_start', { details: `AlShrouq Support System v3.0.0 running on port ${PORT}` });
  console.log(`AlShrouq Support System running on port ${PORT}`);
  console.log(`API: http://localhost:${PORT}`);
  console.log(`Tickets: http://localhost:${PORT}/api/tickets`);
  console.log(`AI Chat: POST http://localhost:${PORT}/api/ai/chat`);
});