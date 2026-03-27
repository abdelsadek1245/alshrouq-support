const express = require('express');
const router = express.Router();
const alshrouq = require('../services/alshrouq');
const db = require('../db/database');

// ============================================
// Orders API — DB only (data from webhooks)
// البيانات بتيجي من الشروق عبر webhooks فقط
// يتخزن بس لو مرتبط بتيكت مفتوح
// ============================================

function formatOrder(o) {
  return {
    order_id: String(o.order_id || o.id || ''),
    status: o.status_text || alshrouq.getStatusText(o.status_id, 'ar') || '—',
    status_id: o.status_id || null,
    restaurant_name: o.branch_name || o.restaurant_name || '—',
    customer_name: o.customer_name || '—',
    customer_phone: o.customer_phone || '—',
    customer_address: o.customer_address || '—',
    customer_lat: o.customer_lat || null,
    customer_lng: o.customer_lng || null,
    branch_lat: o.branch_lat || null,
    branch_lng: o.branch_lng || null,
    branch_name: o.branch_name || '—',
    driver_name: o.driver_name || '—',
    driver_id: o.driver_id || null,
    driver_lat: o.driver_lat || null,
    driver_lng: o.driver_lng || null,
    total: o.value || o.total || 0,
    currency: 'SAR',
    payment_type: o.payment_type === 1 ? 'CASH' : o.payment_type === 2 ? 'CREDIT' : (o.payment_type || '—'),
    details: o.details || '',
    client_order_id: o.client_order_id || '',
    created_at: o.created_at || '',
    deliver_at: o.deliver_at || '',
    updated_at: o.updated_at || '',
  };
}

// ── SPECIFIC ROUTES FIRST (before :order_id wildcard) ──

// ── GET all active orders (only ticket-related ones in DB) ──
router.get('/list/active', (req, res) => {
  const orders = db.getActiveOrders();
  res.json({ success: true, count: orders.length, orders: orders.map(o => formatOrder(o)) });
});

// ── Config endpoints ──
router.get('/config/statuses', (req, res) => {
  res.json({ success: true, statuses: alshrouq.ORDER_STATUSES });
});

// ── WILDCARD ROUTES LAST ──

// ── GET order by ID — DB only (webhook data for open tickets) ──
router.get('/:order_id', (req, res) => {
  const { order_id } = req.params;
  const stored = db.getOrder(order_id);
  if (stored) {
    return res.json({ success: true, order: formatOrder(stored) });
  }
  res.status(404).json({ success: false, error: 'الطلب غير موجود — البيانات تتوفر فقط للتيكتات المفتوحة' });
});

// ── GET driver location history ──
router.get('/:order_id/tracking', (req, res) => {
  const { order_id } = req.params;
  const limit = Math.min(parseInt(req.query.limit) || 50, 200);
  const history = db.getDriverLocationHistory(order_id, limit);
  const order = db.getOrder(order_id);
  res.json({
    success: true,
    order_id,
    current: order ? { driver_lat: order.driver_lat, driver_lng: order.driver_lng } : null,
    history,
  });
});

module.exports = router;
