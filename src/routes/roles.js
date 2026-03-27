const express = require('express');
const router = express.Router();
const db = require('../db/sqlite');
const { requireAuth, requirePermission } = require('../middleware/auth');
const logger = require('../middleware/logger');
const { loadRolesFromDB, ALL_PERMISSIONS } = require('../db/users');

// Prepared statements
const stmts = {
  getAll: db.prepare('SELECT * FROM roles ORDER BY level ASC'),
  getActive: db.prepare('SELECT * FROM roles WHERE active = 1 ORDER BY level ASC'),
  getByKey: db.prepare('SELECT * FROM roles WHERE key = ?'),
  insert: db.prepare('INSERT INTO roles (key, label, label_ar, level, permissions, is_system, active) VALUES (@key, @label, @label_ar, @level, @permissions, @is_system, @active)'),
  update: db.prepare('UPDATE roles SET label = @label, label_ar = @label_ar, level = @level, permissions = @permissions WHERE key = @key'),
  toggleActive: db.prepare('UPDATE roles SET active = @active WHERE key = @key'),
  deleteRole: db.prepare('DELETE FROM roles WHERE key = ?'),
  countUsersWithRole: db.prepare('SELECT COUNT(*) as c FROM users WHERE role = ?'),
};

// GET /api/roles — list all roles
router.get('/', requireAuth, (req, res) => {
  const roles = req.query.all === '1' ? stmts.getAll.all() : stmts.getActive.all();
  const parsed = roles.map(r => ({
    ...r,
    permissions: JSON.parse(r.permissions || '[]'),
    is_system: !!r.is_system,
    active: !!r.active
  }));
  res.json({ success: true, roles: parsed });
});

// GET /api/roles/permissions — list all available permissions
router.get('/permissions', requireAuth, (req, res) => {
  res.json({ success: true, permissions: ALL_PERMISSIONS });
});

// POST /api/roles — create a new role
router.post('/', requireAuth, requirePermission('manage_roles'), (req, res) => {
  const { key, label, label_ar, level, permissions } = req.body;

  if (!key || !label || !label_ar || level === undefined) {
    return res.status(400).json({ success: false, message: 'key, label, label_ar, level are required' });
  }

  // Validate key format (alphanumeric + underscore only)
  if (!/^[a-z][a-z0-9_]{1,30}$/.test(key)) {
    return res.status(400).json({ success: false, message: 'Key must start with a letter, contain only lowercase letters, numbers, underscores (2-31 chars)' });
  }

  // Validate level is a number 1-5
  const lvl = parseInt(level, 10);
  if (isNaN(lvl) || lvl < 1 || lvl > 5) {
    return res.status(400).json({ success: false, message: 'Level must be between 1 and 5' });
  }

  // Validate permissions array
  const validKeys = ALL_PERMISSIONS.map(p => p.key);
  const perms = Array.isArray(permissions) ? permissions.filter(p => validKeys.includes(p)) : [];

  // Check if key already exists
  if (stmts.getByKey.get(key)) {
    return res.status(400).json({ success: false, message: 'Role key already exists' });
  }

  try {
    stmts.insert.run({
      key,
      label: label.trim(),
      label_ar: label_ar.trim(),
      level: lvl,
      permissions: JSON.stringify(perms),
      is_system: 0,
      active: 1
    });

    // Refresh in-memory ROLES
    loadRolesFromDB();

    const role = stmts.getByKey.get(key);
    logger.info('role_created', { user_id: req.user.user_id, username: req.user.username, ip: req.ip, details: { key, label, label_ar, level: lvl } });
    res.json({ success: true, role: { ...role, permissions: JSON.parse(role.permissions), is_system: false, active: true } });
  } catch (e) {
    return res.status(500).json({ success: false, message: 'Failed to create role' });
  }
});

// PATCH /api/roles/:key — update a role
router.patch('/:key', requireAuth, requirePermission('manage_roles'), (req, res) => {
  const { key } = req.params;
  const existing = stmts.getByKey.get(key);
  if (!existing) return res.status(404).json({ success: false, message: 'Role not found' });

  const { label, label_ar, level, permissions, active } = req.body;

  // Toggle active
  if (active !== undefined) {
    // Don't deactivate admin
    if (key === 'admin' && !active) {
      return res.status(400).json({ success: false, message: 'Cannot deactivate admin role' });
    }
    stmts.toggleActive.run({ active: active ? 1 : 0, key });
  }

  // Update fields
  const lvl = level !== undefined ? parseInt(level, 10) : existing.level;
  if (level !== undefined && (isNaN(lvl) || lvl < 1 || lvl > 5)) {
    return res.status(400).json({ success: false, message: 'Level must be between 1 and 5' });
  }

  const validKeys = ALL_PERMISSIONS.map(p => p.key);
  const perms = Array.isArray(permissions) ? permissions.filter(p => validKeys.includes(p)) : JSON.parse(existing.permissions || '[]');

  stmts.update.run({
    label: (label || existing.label).trim(),
    label_ar: (label_ar || existing.label_ar).trim(),
    level: lvl,
    permissions: JSON.stringify(perms),
    key
  });

  // Refresh in-memory ROLES
  loadRolesFromDB();

  const updated = stmts.getByKey.get(key);
  logger.info('role_updated', { user_id: req.user.user_id, username: req.user.username, ip: req.ip, details: { key } });
  res.json({ success: true, role: { ...updated, permissions: JSON.parse(updated.permissions), is_system: !!updated.is_system, active: !!updated.active } });
});

// DELETE /api/roles/:key — delete a non-system role
router.delete('/:key', requireAuth, requirePermission('manage_roles'), (req, res) => {
  const { key } = req.params;
  const existing = stmts.getByKey.get(key);
  if (!existing) return res.status(404).json({ success: false, message: 'Role not found' });

  if (existing.is_system) {
    return res.status(400).json({ success: false, message: 'Cannot delete system role' });
  }

  // Check if any users are using this role
  const count = stmts.countUsersWithRole.get(key).c;
  if (count > 0) {
    return res.status(400).json({ success: false, message: `Cannot delete role: ${count} user(s) still assigned to it` });
  }

  stmts.deleteRole.run(key);
  loadRolesFromDB();

  logger.info('role_deleted', { user_id: req.user.user_id, username: req.user.username, ip: req.ip, details: { key } });
  res.json({ success: true, message: 'Role deleted' });
});

module.exports = router;
