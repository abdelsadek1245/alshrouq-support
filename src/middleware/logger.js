const db = require('../db/sqlite');

// ===== CREATE LOGS TABLE =====
db.exec(`
  CREATE TABLE IF NOT EXISTS logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    level TEXT NOT NULL DEFAULT 'info',
    action TEXT NOT NULL,
    user_id TEXT,
    username TEXT,
    ip TEXT,
    method TEXT,
    path TEXT,
    status_code INTEGER,
    details TEXT,
    duration_ms INTEGER,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_logs_level ON logs(level);
  CREATE INDEX IF NOT EXISTS idx_logs_action ON logs(action);
  CREATE INDEX IF NOT EXISTS idx_logs_user ON logs(user_id);
  CREATE INDEX IF NOT EXISTS idx_logs_created ON logs(created_at);
`);

// ===== PREPARED STATEMENTS =====
const insertLog = db.prepare(`
  INSERT INTO logs (level, action, user_id, username, ip, method, path, status_code, details, duration_ms, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const getLogs = db.prepare(`
  SELECT * FROM logs ORDER BY id DESC LIMIT ?
`);

const getLogsByFilter = db.prepare(`
  SELECT * FROM logs WHERE level = ? ORDER BY id DESC LIMIT ?
`);

const getLogsByAction = db.prepare(`
  SELECT * FROM logs WHERE action = ? ORDER BY id DESC LIMIT ?
`);

const getLogsByUser = db.prepare(`
  SELECT * FROM logs WHERE user_id = ? ORDER BY id DESC LIMIT ?
`);

const getLogStats = db.prepare(`
  SELECT 
    level,
    COUNT(*) as count
  FROM logs
  WHERE created_at >= ?
  GROUP BY level
`);

const countLogs = db.prepare('SELECT COUNT(*) as c FROM logs');

// ===== LOG FUNCTIONS =====

function log(level, action, data = {}) {
  const now = new Date().toISOString();
  insertLog.run(
    level,
    action,
    data.user_id || null,
    data.username || null,
    data.ip || null,
    data.method || null,
    data.path || null,
    data.status_code || null,
    data.details ? (typeof data.details === 'string' ? data.details : JSON.stringify(data.details)) : null,
    data.duration_ms || null,
    now
  );

  // Also print to console for dev
  const prefix = { error: '❌', warn: '⚠️', info: 'ℹ️', debug: '🔍' }[level] || 'ℹ️';
  console.log(`${prefix} [${level.toUpperCase()}] ${action}${data.details ? ' — ' + (typeof data.details === 'string' ? data.details : JSON.stringify(data.details)) : ''}`);
}

function info(action, data) { log('info', action, data); }
function warn(action, data) { log('warn', action, data); }
function error(action, data) { log('error', action, data); }

// ===== REQUEST LOGGER MIDDLEWARE =====
function requestLogger(req, res, next) {
  const start = Date.now();

  // Capture original end to log after response
  const originalEnd = res.end;
  res.end = function (...args) {
    const duration = Date.now() - start;
    const ip = req.ip || req.connection?.remoteAddress || 'unknown';

    // Don't log static files or health checks
    if (req.path.startsWith('/socket.io') || req.path === '/' || req.path.endsWith('.html') || req.path.endsWith('.js') || req.path.endsWith('.css') || req.path.endsWith('.ico')) {
      return originalEnd.apply(this, args);
    }

    log('info', 'api_request', {
      user_id: req.user?.user_id,
      username: req.user?.username,
      ip,
      method: req.method,
      path: req.path,
      status_code: res.statusCode,
      duration_ms: duration
    });

    return originalEnd.apply(this, args);
  };

  next();
}

// ===== QUERY FUNCTIONS =====

function queryLogs({ level, action, user_id, limit = 100 } = {}) {
  if (user_id) return getLogsByUser.all(user_id, limit);
  if (action) return getLogsByAction.all(action, limit);
  if (level) return getLogsByFilter.all(level, limit);
  return getLogs.all(limit);
}

function getStats(since) {
  const sinceDate = since || new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const stats = getLogStats.all(sinceDate);
  const total = countLogs.get().c;
  return { total, breakdown: stats };
}

module.exports = { log, info, warn, error, requestLogger, queryLogs, getStats };
