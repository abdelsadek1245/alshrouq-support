const express = require('express');
const router = express.Router();
const db = require('../db/database');
const sqliteDb = require('../db/sqlite');
const { v4: uuidv4 } = require('uuid');
const alshrouq = require('../services/alshrouq');
const { findAgentForRouting } = require('../db/users');

// Auto-save city/brand from webhooks (INSERT OR IGNORE — no duplicates)
const autoInsertCity = sqliteDb.prepare('INSERT OR IGNORE INTO cities (name_ar, name_en) VALUES (?, ?)');
const autoInsertBrand = sqliteDb.prepare('INSERT OR IGNORE INTO brands (name_ar, name_en) VALUES (?, ?)');

// ============================================
// AlShrouq Webhook Receiver
// الشروق بتبعتلنا — إحنا بنستقبل
// ============================================

// Store io instance for real-time broadcasting
let ioInstance = null;
function setIO(io) { ioInstance = io; }

// Webhook authentication
function validateWebhook(req, res, next) {
  const webhookSecret = process.env.WEBHOOK_SECRET;
  if (webhookSecret) {
    const provided = req.headers['x-webhook-secret'] || req.query.secret;
    if (provided !== webhookSecret) {
      return res.status(401).json({ success: false, error: 'Invalid webhook secret' });
    }
  }
  next();
}

// ══════════════════════════════════════════
// 1. NEW ORDER — (disabled: orders only stored via /ticket)
// الطلبات تتخزن فقط لما تيجي مع تيكت
// ══════════════════════════════════════════

// ══════════════════════════════════════════
// 2. STATUS UPDATE — حالة الطلب اتغيرت
// POST /api/webhook/order/status
// يتحدث بس لو الطلب موجود (مرتبط بتيكت)
// ══════════════════════════════════════════
router.post('/order/status', validateWebhook, (req, res) => {
  try {
    const { order_id, status_id, status } = req.body;
    const sid = status_id || status;
    if (!order_id || sid === undefined) {
      return res.status(400).json({ success: false, error: 'order_id and status_id required' });
    }

    db.logWebhook('order.status', req.body);

    // Only update if this order exists in DB (i.e. has an associated ticket)
    const existing = db.getOrder(order_id);
    if (!existing) {
      return res.json({ success: true, message: 'Order not tracked (no open ticket)', ignored: true });
    }

    const statusText = alshrouq.getStatusText(sid, 'ar');
    const order = db.updateOrderStatus(order_id, sid, statusText);

    // Broadcast to dashboard in real-time
    if (ioInstance) {
      ioInstance.to('dashboard').emit('order_status_updated', {
        order_id: String(order_id),
        status_id: sid,
        status_text: statusText,
        order: order || existing,
      });
    }

    // Auto-update ticket status
    autoUpdateTicketStatus(order_id, sid, statusText);

    res.json({ success: true, message: 'Status updated', status_text: statusText });
  } catch (e) {
    console.error('Webhook status error:', e.message);
    res.status(500).json({ success: false, error: e.message });
  }
});

// ══════════════════════════════════════════
// 3. DRIVER LOCATION — موقع المندوب اتحدث
// POST /api/webhook/driver/location
// يتخزن بس لو الطلب مرتبط بتيكت مفتوح
// ══════════════════════════════════════════
router.post('/driver/location', validateWebhook, (req, res) => {
  try {
    const { order_id, driver_id, lat, lng } = req.body;
    if (!order_id || !driver_id || lat === undefined || lng === undefined) {
      return res.status(400).json({ success: false, error: 'order_id, driver_id, lat, lng required' });
    }

    // Only track if this order has an open ticket
    const existing = db.getOrder(order_id);
    if (!existing) {
      return res.json({ success: true, message: 'Order not tracked (no open ticket)', ignored: true });
    }

    // Check ticket is still open
    const tickets = db.getTicketsByFilter({ order_id: String(order_id) });
    const hasOpenTicket = tickets.some(t => t.status !== 'closed');
    if (!hasOpenTicket) {
      return res.json({ success: true, message: 'No open ticket for this order', ignored: true });
    }

    db.logWebhook('driver.location', req.body);
    db.updateDriverLocation(order_id, driver_id, lat, lng);

    // Broadcast live to dashboard
    if (ioInstance) {
      ioInstance.to('dashboard').emit('driver_location_updated', {
        order_id: String(order_id),
        driver_id: String(driver_id),
        lat: parseFloat(lat),
        lng: parseFloat(lng),
        timestamp: new Date().toISOString(),
      });
    }

    res.json({ success: true, message: 'Location updated' });
  } catch (e) {
    console.error('Webhook driver location error:', e.message);
    res.status(500).json({ success: false, error: e.message });
  }
});

// ══════════════════════════════════════════
// 4. TICKET REQUEST — طلب فتح تيكت من الشروق
// POST /api/webhook/ticket
// ══════════════════════════════════════════
router.post('/ticket', validateWebhook, (req, res) => {
  try {
    const data = req.body;
    db.logWebhook('ticket.new', data);

    const ticketId = 'TKT-' + uuidv4().slice(0, 8).toUpperCase();
    const now = new Date().toISOString();

    // Save order data if provided
    if (data.order_id) {
      db.upsertOrder({
        order_id: data.order_id,
        client_order_id: data.client_order_id,
        status_id: data.status_id,
        status_text: data.status_id ? alshrouq.getStatusText(data.status_id, 'ar') : null,
        branch_id: data.branch_id,
        branch_name: data.branch_name,
        branch_lat: data.branch_lat,
        branch_lng: data.branch_lng,
        customer_name: data.customer_name,
        customer_phone: data.customer_phone,
        customer_address: data.customer_address,
        customer_lat: data.customer_lat,
        customer_lng: data.customer_lng,
        driver_id: data.driver_id,
        driver_name: data.driver_name,
        value: data.value,
        payment_type: data.payment_type,
      });
    }

    // Create the ticket with city/area from order data
    const city = data.city || data.branch_city || null;
    const area = data.area || data.branch_area || data.customer_area || null;
    const brandName = data.brand_name || null;

    // Auto-save city and brand to system (skip duplicates)
    if (city) {
      try { autoInsertCity.run(city.trim(), city.trim()); } catch (e) {}
    }
    if (brandName) {
      try { autoInsertBrand.run(brandName.trim(), brandName.trim()); } catch (e) {}
    }

    // Auto-assign to agent based on city/area
    let assignedTo = null;
    const matchedAgent = findAgentForRouting(city, area);
    if (matchedAgent) {
      assignedTo = matchedAgent.user_id;
    }

    const ticket = db.addTicket({
      ticket_id: ticketId,
      order_id: data.order_id || '',
      driver_id: data.driver_id || null,
      restaurant_id: data.restaurant_id || null,
      restaurant_name: data.restaurant_name || data.branch_name || null,
      branch_name: data.branch_name || null,
      brand_name: data.brand_name || null,
      ticket_type: data.ticket_type || 'driver',
      category: data.category || data.issue_type || null,
      status: 'open',
      was_escalated: false,
      assigned_to: assignedTo,
      city: city,
      area: area,
      created_at: now,
      updated_at: now,
      resolved_at: null,
    });

    // Add initial message if provided
    if (data.message || data.issue_description) {
      db.addMessage(ticketId, {
        role: 'user',
        content: data.message || data.issue_description,
        timestamp: now,
      });
    }

    // Broadcast to dashboard
    if (ioInstance) {
      ioInstance.to('dashboard').emit('dashboard_new_ticket', ticket);
      // Notify specific agent if auto-assigned
      if (assignedTo) {
        ioInstance.to('agent_' + assignedTo).emit('ticket_assigned', ticket);
      }
    }

    res.json({ success: true, message: 'Ticket created', ticket_id: ticketId, assigned_to: assignedTo });
  } catch (e) {
    console.error('Webhook ticket error:', e.message);
    res.status(500).json({ success: false, error: e.message });
  }
});

// Bulk endpoint removed — data only stored for open tickets

// ══════════════════════════════════════════
// GET webhook log (for debugging)
// ══════════════════════════════════════════
router.get('/log', (req, res) => {
  const limit = Math.min(parseInt(req.query.limit) || 50, 200);
  const logs = require('../db/sqlite')
    .prepare('SELECT * FROM webhook_log ORDER BY received_at DESC LIMIT ?')
    .all(limit);
  res.json({ success: true, count: logs.length, logs });
});

// ══════════════════════════════════════════
// Helper: auto-update ticket when order status changes
// ══════════════════════════════════════════
function autoUpdateTicketStatus(orderId, statusId, statusText) {
  // Find open tickets for this order
  const tickets = db.getTicketsByFilter({ order_id: String(orderId) });
  const openTickets = tickets.filter(t => t.status !== 'closed');

  for (const ticket of openTickets) {
    // If order delivered (9) or cancelled (10) → optionally add a system message
    if (statusId === 9 || statusId === 10) {
      db.addMessage(ticket.ticket_id, {
        role: 'assistant',
        content: `📦 تحديث تلقائي: حالة الطلب تغيرت إلى "${statusText}"`,
        timestamp: new Date().toISOString(),
      });

      if (ioInstance) {
        ioInstance.to(ticket.ticket_id).emit('new_message', {
          ticket_id: ticket.ticket_id,
          role: 'assistant',
          content: `📦 تحديث تلقائي: حالة الطلب تغيرت إلى "${statusText}"`,
          timestamp: new Date().toISOString(),
        });
        ioInstance.to('dashboard').emit('dashboard_new_message', {
          ticket_id: ticket.ticket_id,
          role: 'assistant',
          content: `📦 حالة الطلب: ${statusText}`,
          timestamp: new Date().toISOString(),
        });
      }
    }
  }
}

module.exports = { router, setIO };
