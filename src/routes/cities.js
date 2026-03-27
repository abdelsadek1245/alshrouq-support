const express = require('express');
const router = express.Router();
const db = require('../db/sqlite');
const { requireAuth, requirePermission } = require('../middleware/auth');
const logger = require('../middleware/logger');

// Prepared statements
const stmts = {
  getAll: db.prepare('SELECT * FROM cities ORDER BY name_ar'),
  getActive: db.prepare('SELECT * FROM cities WHERE active = 1 ORDER BY name_ar'),
  getById: db.prepare('SELECT * FROM cities WHERE id = ?'),
  insert: db.prepare('INSERT INTO cities (name_ar, name_en) VALUES (@name_ar, @name_en)'),
  update: db.prepare('UPDATE cities SET name_ar = @name_ar, name_en = @name_en WHERE id = @id'),
  toggleActive: db.prepare('UPDATE cities SET active = @active WHERE id = @id'),
  deleteCity: db.prepare('DELETE FROM cities WHERE id = ?'),
};

// GET /api/cities — list all cities (active only by default, ?all=1 for all)
router.get('/', requireAuth, (req, res) => {
  const cities = req.query.all === '1' ? stmts.getAll.all() : stmts.getActive.all();
  res.json({ success: true, cities });
});

// POST /api/cities — add a new city
router.post('/', requireAuth, requirePermission('manage_agents'), (req, res) => {
  const { name_ar, name_en } = req.body;
  if (!name_ar || !name_en) {
    return res.status(400).json({ success: false, message: 'name_ar and name_en are required' });
  }

  try {
    const result = stmts.insert.run({ name_ar: name_ar.trim(), name_en: name_en.trim() });
    const city = stmts.getById.get(result.lastInsertRowid);
    logger.info('city_created', { user_id: req.user.user_id, username: req.user.username, ip: req.ip, details: { name_ar, name_en } });
    res.json({ success: true, city });
  } catch (e) {
    if (e.message.includes('UNIQUE')) {
      return res.status(400).json({ success: false, message: 'City already exists' });
    }
    return res.status(500).json({ success: false, message: 'Failed to create city' });
  }
});

// PATCH /api/cities/:id — update city
router.patch('/:id', requireAuth, requirePermission('manage_agents'), (req, res) => {
  const { id } = req.params;
  const existing = stmts.getById.get(id);
  if (!existing) return res.status(404).json({ success: false, message: 'City not found' });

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
        return res.status(400).json({ success: false, message: 'City name already exists' });
      }
      return res.status(500).json({ success: false, message: 'Failed to update city' });
    }
  }

  const updated = stmts.getById.get(id);
  logger.info('city_updated', { user_id: req.user.user_id, username: req.user.username, ip: req.ip, details: { city_id: id } });
  res.json({ success: true, city: updated });
});

// DELETE /api/cities/:id
router.delete('/:id', requireAuth, requirePermission('manage_agents'), (req, res) => {
  const { id } = req.params;
  const existing = stmts.getById.get(id);
  if (!existing) return res.status(404).json({ success: false, message: 'City not found' });

  stmts.deleteCity.run(id);
  logger.warn('city_deleted', { user_id: req.user.user_id, username: req.user.username, ip: req.ip, details: { name_ar: existing.name_ar, name_en: existing.name_en } });
  res.json({ success: true, message: 'City deleted' });
});

module.exports = router;
