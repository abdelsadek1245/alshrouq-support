const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const db = require('../db/database');

// Get all templates
router.get('/', requireAuth, (req, res) => {
  const templates = db.getTemplates();
  res.json({ success: true, templates });
});

// Create template
router.post('/', requireAuth, (req, res) => {
  const { title, content, category, language } = req.body;
  if (!title || !content) {
    return res.status(400).json({ success: false, message: 'title and content are required' });
  }
  const template = db.addTemplate({ title, content, category, language, created_by: req.user.user_id });
  res.status(201).json({ success: true, template });
});

// Update template
router.patch('/:id', requireAuth, (req, res) => {
  const updated = db.updateTemplate(req.params.id, req.body);
  if (!updated) return res.status(404).json({ success: false, message: 'Template not found' });
  res.json({ success: true, template: updated });
});

// Delete template
router.delete('/:id', requireAuth, (req, res) => {
  const deleted = db.deleteTemplate(req.params.id);
  if (!deleted) return res.status(404).json({ success: false, message: 'Template not found' });
  res.json({ success: true, message: 'Template deleted' });
});

// Use template (increment usage count)
router.post('/:id/use', requireAuth, (req, res) => {
  db.incrementTemplateUsage(req.params.id);
  res.json({ success: true });
});

module.exports = router;
