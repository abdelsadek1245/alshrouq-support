const express = require('express');
const router = express.Router();
const { requireAuth, requirePermission } = require('../middleware/auth');
const logger = require('../middleware/logger');

// Get logs (admin/ops_manager only)
router.get('/', requireAuth, requirePermission('view_reports'), (req, res) => {
  const { level, action, user_id, limit } = req.query;
  const maxLimit = Math.min(parseInt(limit) || 100, 500);
  const logs = logger.queryLogs({ level, action, user_id, limit: maxLimit });
  res.json({ success: true, count: logs.length, logs });
});

// Get log stats (last 24h breakdown)
router.get('/stats', requireAuth, requirePermission('view_reports'), (req, res) => {
  const { since } = req.query;
  const stats = logger.getStats(since);
  res.json({ success: true, stats });
});

module.exports = router;
