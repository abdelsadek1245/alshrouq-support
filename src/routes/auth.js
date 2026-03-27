const express = require('express');
const router = express.Router();
const { verifyPassword, createUser, getUsers, updateUser, deleteUser, ROLES } = require('../db/users');
const { generateToken, requireAuth, requirePermission, requireLevel } = require('../middleware/auth');
const { loginLimiter } = require('../middleware/rateLimiter');
const logger = require('../middleware/logger');

// ===== LOGIN =====
router.post('/login', loginLimiter, async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ success: false, message: 'Username and password required' });
  }

  const user = await verifyPassword(username, password);
  if (!user) {
    logger.warn('login_failed', { ip: req.ip, details: `Failed login attempt for: ${username}` });
    return res.status(401).json({ success: false, message: 'Invalid credentials' });
  }

  logger.info('login_success', { user_id: user.user_id, username: user.username, ip: req.ip });
  const token = generateToken(user);
  res.json({
    success: true,
    token,
    user: {
      user_id: user.user_id,
      username: user.username,
      full_name: user.full_name,
      role: user.role,
      role_label: ROLES[user.role]?.label,
      role_label_ar: ROLES[user.role]?.label_ar,
      permissions: ROLES[user.role]?.permissions || [],
      assigned_cities: user.assigned_cities || [],
      assigned_areas: user.assigned_areas || [],
      assigned_brands: user.assigned_brands || []
    }
  });
});

// ===== GET CURRENT USER =====
router.get('/me', requireAuth, (req, res) => {
  const role = ROLES[req.user.role];
  res.json({
    success: true,
    user: {
      ...req.user,
      role_label: role?.label,
      role_label_ar: role?.label_ar,
      permissions: role?.permissions || []
    }
  });
});

// ===== CHANGE OWN PASSWORD =====
router.patch('/me/password', requireAuth, async (req, res) => {
  const { current_password, new_password } = req.body;
  if (!current_password || !new_password) {
    return res.status(400).json({ success: false, message: 'current_password and new_password required' });
  }
  if (new_password.length < 6) {
    return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
  }

  const verified = await verifyPassword(req.user.username, current_password);
  if (!verified) {
    return res.status(401).json({ success: false, message: 'Current password is incorrect' });
  }

  const updated = await updateUser(req.user.user_id, { password: new_password });
  res.json({ success: true, message: 'Password updated' });
});

// ===== GET ROLES LIST =====
router.get('/roles', requireAuth, (req, res) => {
  const roles = Object.entries(ROLES).map(([key, val]) => ({
    key,
    ...val
  }));
  res.json({ success: true, roles });
});

// ===== ADMIN: LIST ALL USERS =====
router.get('/users', requireAuth, requirePermission('manage_agents'), (req, res) => {
  const users = getUsers();
  res.json({ success: true, users });
});

// ===== ADMIN: CREATE USER =====
router.post('/users', requireAuth, requirePermission('manage_agents'), async (req, res) => {
  const { username, password, full_name, role, assigned_cities, assigned_areas, assigned_brands } = req.body;

  if (!username || !password || !full_name || !role) {
    return res.status(400).json({ success: false, message: 'All fields required: username, password, full_name, role' });
  }

  if (password.length < 6) {
    return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
  }

  // Validate assigned_cities and assigned_areas are arrays if provided
  if (assigned_cities && !Array.isArray(assigned_cities)) {
    return res.status(400).json({ success: false, message: 'assigned_cities must be an array' });
  }
  if (assigned_areas && !Array.isArray(assigned_areas)) {
    return res.status(400).json({ success: false, message: 'assigned_areas must be an array' });
  }
  if (assigned_brands && !Array.isArray(assigned_brands)) {
    return res.status(400).json({ success: false, message: 'assigned_brands must be an array' });
  }

  // Cannot create user with higher role level than yourself
  const myLevel = ROLES[req.user.role]?.level || 0;
  const targetLevel = ROLES[role]?.level || 0;
  if (targetLevel > myLevel) {
    return res.status(403).json({ success: false, message: 'Cannot create user with higher role than yours' });
  }

  const result = await createUser({ username, password, full_name, role, assigned_cities, assigned_areas, assigned_brands });
  if (result.error) {
    return res.status(400).json({ success: false, message: result.error });
  }

  logger.info('user_created', { user_id: req.user.user_id, username: req.user.username, ip: req.ip, details: { new_user: username, role, assigned_cities, assigned_areas, assigned_brands } });
  res.json({ success: true, user: result.user });
});

// ===== ADMIN: UPDATE USER =====
router.patch('/users/:user_id', requireAuth, requirePermission('manage_agents'), async (req, res) => {
  const { user_id } = req.params;
  const updates = req.body;

  // Cannot modify yourself through this endpoint
  if (user_id === req.user.user_id) {
    return res.status(400).json({ success: false, message: 'Use /me endpoints to modify your own account' });
  }

  // If changing role, check level
  if (updates.role) {
    const myLevel = ROLES[req.user.role]?.level || 0;
    const targetLevel = ROLES[updates.role]?.level || 0;
    if (targetLevel > myLevel) {
      return res.status(403).json({ success: false, message: 'Cannot assign role higher than yours' });
    }
  }

  const updated = await updateUser(user_id, updates);
  if (!updated) {
    return res.status(404).json({ success: false, message: 'User not found' });
  }

  logger.info('user_updated', { user_id: req.user.user_id, username: req.user.username, ip: req.ip, details: { target_user: user_id, changes: Object.keys(updates) } });
  res.json({ success: true, user: updated });
});

// ===== ADMIN: DELETE USER =====
router.delete('/users/:user_id', requireAuth, requirePermission('manage_roles'), (req, res) => {
  const { user_id } = req.params;

  if (user_id === req.user.user_id) {
    return res.status(400).json({ success: false, message: 'Cannot delete yourself' });
  }

  const deleted = deleteUser(user_id);
  if (!deleted) {
    return res.status(404).json({ success: false, message: 'User not found' });
  }

  logger.warn('user_deleted', { user_id: req.user.user_id, username: req.user.username, ip: req.ip, details: { deleted_user: user_id } });
  res.json({ success: true, message: 'User deleted' });
});

module.exports = router;
