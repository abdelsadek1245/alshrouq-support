const jwt = require('jsonwebtoken');
const { findUserById, ROLES } = require('../db/users');

const JWT_SECRET = process.env.JWT_SECRET || 'alshrouq-support-secret-key-change-in-production';
const JWT_EXPIRES = '24h';

// Generate JWT token
function generateToken(user) {
  return jwt.sign(
    { user_id: user.user_id, username: user.username, role: user.role },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES }
  );
}

// Middleware: require authentication
function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, message: 'Authentication required' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = findUserById(decoded.user_id);
    if (!user || !user.active) {
      return res.status(401).json({ success: false, message: 'User not found or inactive' });
    }
    const { password_hash, ...safe } = user;
    req.user = safe;
    next();
  } catch (e) {
    return res.status(401).json({ success: false, message: 'Invalid or expired token' });
  }
}

// Middleware: require specific permission
function requirePermission(...permissions) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }

    const userRole = ROLES[req.user.role];
    if (!userRole) {
      return res.status(403).json({ success: false, message: 'Invalid role' });
    }

    const hasPermission = permissions.some(p => userRole.permissions.includes(p));
    if (!hasPermission) {
      return res.status(403).json({ success: false, message: 'Insufficient permissions' });
    }

    next();
  };
}

// Middleware: require minimum role level
function requireLevel(minLevel) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }

    const userRole = ROLES[req.user.role];
    if (!userRole || userRole.level < minLevel) {
      return res.status(403).json({ success: false, message: 'Insufficient role level' });
    }

    next();
  };
}

module.exports = {
  JWT_SECRET,
  generateToken,
  requireAuth,
  requirePermission,
  requireLevel
};
