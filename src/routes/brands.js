const express = require('express');
const router = express.Router();
const db = require('../db/sqlite');
const { requireAuth, requirePermission } = require('../middleware/auth');
const logger = require('../middleware/logger');

// Prepared statements
const stmts = {
  getAll: db.prepare('SELECT * FROM brands ORDER BY name_ar'),
  getActive: db.prepare('SELECT * FROM brands WHERE active = 1 ORDER BY name_ar'),
  getById: db.prepare('SELECT * FROM brands WHERE id = ?'),
  insert: db.prepare('INSERT INTO brands (name_ar, name_en) VALUES (@name_ar, @name_en)'),
  update: db.prepare('UPDATE brands SET name_ar = @name_ar, name_en = @name_en WHERE id = @id'),
  toggleActive: db.prepare('UPDATE brands SET active = @active WHERE id = @id'),
  deleteBrand: db.prepare('DELETE FROM brands WHERE id = ?'),
};

// GET /api/brands — list all brands (active only by default, ?all=1 for all)
router.get('/', requireAuth, (req, res) => {
  const brands = req.query.all === '1' ? stmts.getAll.all() : stmts.getActive.all();
  res.json({ success: true, brands });
});

// POST /api/brands — add a new brand
router.post('/', requireAuth, requirePermission('manage_agents'), (req, res) => {
  const { name_ar, name_en } = req.body;
  if (!name_ar || !name_en) {
    return res.status(400).json({ success: false, message: 'name_ar and name_en are required' });
  }

  try {
    const result = stmts.insert.run({ name_ar: name_ar.trim(), name_en: name_en.trim() });
    const brand = stmts.getById.get(result.lastInsertRowid);
    logger.info('brand_created', { user_id: req.user.user_id, username: req.user.username, ip: req.ip, details: { name_ar, name_en } });
    res.json({ success: true, brand });
  } catch (e) {
    if (e.message.includes('UNIQUE')) {
      return res.status(400).json({ success: false, message: 'Brand already exists' });
    }
    return res.status(500).json({ success: false, message: 'Failed to create brand' });
  }
});

// PATCH /api/brands/:id — update brand
router.patch('/:id', requireAuth, requirePermission('manage_agents'), (req, res) => {
  const { id } = req.params;
  const existing = stmts.getById.get(id);
  if (!existing) return res.status(404).json({ success: false, message: 'Brand not found' });

  const { name_ar, name_en, active } = req.body;

  if (active !== undefined) {
    stmts.toggleActive.run({ active: active ? 1 : 0, id });
  }

  if (name_ar || name_en) {
    try {
      stmts.update.run({
        name_ar: (name_ar || existing.name_ar).trim(),
        name_en: (name_en || existing.name_en).trim(),
        id
      });
    } catch (e) {
      if (e.message.includes('UNIQUE')) {
        return res.status(400).json({ success: false, message: 'Brand name already exists' });
      }
      return res.status(500).json({ success: false, message: 'Failed to update brand' });
    }
  }

  const updated = stmts.getById.get(id);
  logger.info('brand_updated', { user_id: req.user.user_id, username: req.user.username, ip: req.ip, details: { brand_id: id } });
  res.json({ success: true, brand: updated });
});

// DELETE /api/brands/:id
router.delete('/:id', requireAuth, requirePermission('manage_agents'), (req, res) => {
  const { id } = req.params;
  const existing = stmts.getById.get(id);
  if (!existing) return res.status(404).json({ success: false, message: 'Brand not found' });

  stmts.deleteBrand.run(id);
  logger.warn('brand_deleted', { user_id: req.user.user_id, username: req.user.username, ip: req.ip, details: { name_ar: existing.name_ar, name_en: existing.name_en } });
  res.json({ success: true, message: 'Brand deleted' });
});

module.exports = router;
