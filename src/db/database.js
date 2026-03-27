const db = require('./sqlite');

// ===== PREPARED STATEMENTS (compiled once, reused — much faster) =====
const stmts = {
  // Tickets
  insertTicket: db.prepare(`
    INSERT INTO tickets (ticket_id, order_id, driver_id, restaurant_id, restaurant_name, branch_name, brand_name, ticket_type, category, status, was_escalated, assigned_to, city, area, created_at, updated_at, resolved_at)
    VALUES (@ticket_id, @order_id, @driver_id, @restaurant_id, @restaurant_name, @branch_name, @brand_name, @ticket_type, @category, @status, @was_escalated, @assigned_to, @city, @area, @created_at, @updated_at, @resolved_at)
  `),
  getAllTickets: db.prepare('SELECT * FROM tickets ORDER BY created_at DESC'),
  findTicket: db.prepare('SELECT * FROM tickets WHERE ticket_id = ?'),
  updateTicketStatus: db.prepare('UPDATE tickets SET status = ?, updated_at = ? WHERE ticket_id = ?'),
  updateTicketFields: null, // dynamic — see updateTicket()

  // Messages
  insertMessage: db.prepare('INSERT INTO messages (ticket_id, role, content, timestamp) VALUES (?, ?, ?, ?)'),
  getConversation: db.prepare('SELECT role, content, timestamp FROM messages WHERE ticket_id = ? ORDER BY id ASC'),

  // Stats
  countTotal: db.prepare('SELECT COUNT(*) as c FROM tickets'),
  countOpen: db.prepare("SELECT COUNT(*) as c FROM tickets WHERE status IN ('open', 'ai_active')"),
  countEscalated: db.prepare("SELECT COUNT(*) as c FROM tickets WHERE status = 'escalated'"),
  countClosed: db.prepare("SELECT COUNT(*) as c FROM tickets WHERE status = 'closed'"),
  countResolvedByAI: db.prepare("SELECT COUNT(*) as c FROM tickets WHERE status = 'closed' AND was_escalated = 0"),
};

// --- Tickets ---

function getTickets() {
  return stmts.getAllTickets.all().map(rowToTicket);
}

function addTicket(ticket) {
  stmts.insertTicket.run({
    ticket_id: ticket.ticket_id,
    order_id: ticket.order_id,
    driver_id: ticket.driver_id || null,
    restaurant_id: ticket.restaurant_id || null,
    restaurant_name: ticket.restaurant_name || null,
    branch_name: ticket.branch_name || null,
    brand_name: ticket.brand_name || null,
    ticket_type: ticket.ticket_type,
    category: ticket.category || null,
    status: ticket.status || 'open',
    was_escalated: ticket.was_escalated ? 1 : 0,
    assigned_to: ticket.assigned_to || null,
    city: ticket.city || null,
    area: ticket.area || null,
    created_at: ticket.created_at,
    updated_at: ticket.updated_at,
    resolved_at: ticket.resolved_at || null
  });
  return ticket;
}

function findTicket(ticket_id) {
  const row = stmts.findTicket.get(ticket_id);
  return row ? rowToTicket(row) : null;
}

function updateTicket(ticket_id, updates) {
  const existing = stmts.findTicket.get(ticket_id);
  if (!existing) return null;

  const fields = [];
  const values = [];
  for (const [key, val] of Object.entries(updates)) {
    if (key === 'ticket_id') continue;
    if (key === 'was_escalated') {
      fields.push(`${key} = ?`);
      values.push(val ? 1 : 0);
    } else {
      fields.push(`${key} = ?`);
      values.push(val);
    }
  }
  if (fields.length === 0) return rowToTicket(existing);

  values.push(ticket_id);
  db.prepare(`UPDATE tickets SET ${fields.join(', ')} WHERE ticket_id = ?`).run(...values);

  return findTicket(ticket_id);
}

function getTicketsByFilter(filter) {
  const conditions = [];
  const values = [];
  for (const [key, val] of Object.entries(filter)) {
    if (key === 'cities') {
      // Special: filter by list of cities
      const placeholders = val.map(() => '?').join(',');
      conditions.push(`LOWER(city) IN (${placeholders})`);
      values.push(...val.map(c => c.toLowerCase()));
    } else if (key === 'areas') {
      const placeholders = val.map(() => '?').join(',');
      conditions.push(`LOWER(area) IN (${placeholders})`);
      values.push(...val.map(a => a.toLowerCase()));
    } else {
      conditions.push(`${key} = ?`);
      values.push(val);
    }
  }
  const where = conditions.length > 0 ? 'WHERE ' + conditions.join(' AND ') : '';
  return db.prepare(`SELECT * FROM tickets ${where} ORDER BY created_at DESC`).all(...values).map(rowToTicket);
}

// --- Conversations ---

function getConversation(ticket_id) {
  return stmts.getConversation.all(ticket_id);
}

function addMessage(ticket_id, message) {
  stmts.insertMessage.run(ticket_id, message.role, message.content, message.timestamp);
  return getConversation(ticket_id);
}

// --- Stats / KPIs ---

function getStats() {
  const total = stmts.countTotal.get().c;
  const open = stmts.countOpen.get().c;
  const escalated = stmts.countEscalated.get().c;
  const closed = stmts.countClosed.get().c;
  const resolvedByAI = stmts.countResolvedByAI.get().c;

  return {
    total,
    open,
    escalated,
    closed,
    resolved_by_ai: resolvedByAI,
    ai_resolution_rate: total > 0 ? Math.round((resolvedByAI / total) * 100) : 0
  };
}

// --- Advanced Stats ---

function getAdvancedStats({ from, to, agent_id } = {}) {
  let dateFilter = '';
  const params = [];
  if (from) { dateFilter += ' AND created_at >= ?'; params.push(from); }
  if (to) { dateFilter += ' AND created_at <= ?'; params.push(to); }

  const total = db.prepare(`SELECT COUNT(*) as c FROM tickets WHERE 1=1 ${dateFilter}`).get(...params).c;
  const open = db.prepare(`SELECT COUNT(*) as c FROM tickets WHERE status IN ('open','ai_active') ${dateFilter}`).get(...params).c;
  const escalated = db.prepare(`SELECT COUNT(*) as c FROM tickets WHERE status = 'escalated' ${dateFilter}`).get(...params).c;
  const closed = db.prepare(`SELECT COUNT(*) as c FROM tickets WHERE status = 'closed' ${dateFilter}`).get(...params).c;
  const resolvedByAI = db.prepare(`SELECT COUNT(*) as c FROM tickets WHERE status = 'closed' AND was_escalated = 0 ${dateFilter}`).get(...params).c;

  // Average resolution time
  const avgRes = db.prepare(`SELECT AVG((julianday(resolved_at) - julianday(created_at)) * 1440) as avg_mins FROM tickets WHERE resolved_at IS NOT NULL ${dateFilter}`).get(...params);

  // By category
  const byCategory = db.prepare(`SELECT category, COUNT(*) as count FROM tickets WHERE category IS NOT NULL ${dateFilter} GROUP BY category ORDER BY count DESC LIMIT 10`).all(...params);

  // By hour of day
  const byHour = db.prepare(`SELECT CAST(strftime('%H', created_at) AS INTEGER) as hour, COUNT(*) as count FROM tickets WHERE 1=1 ${dateFilter} GROUP BY hour ORDER BY hour`).all(...params);

  // Daily trend (last 30 days or filtered range)
  const daily = db.prepare(`SELECT date(created_at) as day, COUNT(*) as count, SUM(CASE WHEN status='closed' THEN 1 ELSE 0 END) as closed_count FROM tickets WHERE 1=1 ${dateFilter} GROUP BY day ORDER BY day DESC LIMIT 30`).all(...params);

  // SLA compliance
  const slaBreached = db.prepare(`SELECT COUNT(*) as c FROM tickets WHERE sla_deadline IS NOT NULL AND ((status != 'closed' AND datetime('now') > sla_deadline) OR (resolved_at IS NOT NULL AND resolved_at > sla_deadline)) ${dateFilter}`).get(...params).c;
  const slaTotal = db.prepare(`SELECT COUNT(*) as c FROM tickets WHERE sla_deadline IS NOT NULL ${dateFilter}`).get(...params).c;

  // Agent performance
  let agentStats = [];
  if (agent_id) {
    agentStats = db.prepare(`SELECT assigned_to, COUNT(*) as total, SUM(CASE WHEN status='closed' THEN 1 ELSE 0 END) as closed FROM tickets WHERE assigned_to = ? ${dateFilter} GROUP BY assigned_to`).all(agent_id, ...params);
  } else {
    agentStats = db.prepare(`SELECT assigned_to, COUNT(*) as total, SUM(CASE WHEN status='closed' THEN 1 ELSE 0 END) as closed FROM tickets WHERE assigned_to IS NOT NULL ${dateFilter} GROUP BY assigned_to ORDER BY total DESC`).all(...params);
  }

  return {
    total, open, escalated, closed,
    resolved_by_ai: resolvedByAI,
    ai_resolution_rate: total > 0 ? Math.round((resolvedByAI / total) * 100) : 0,
    avg_resolution_mins: avgRes.avg_mins ? Math.round(avgRes.avg_mins) : null,
    by_category: byCategory,
    by_hour: byHour,
    daily_trend: daily.reverse(),
    sla: { total: slaTotal, breached: slaBreached, compliance: slaTotal > 0 ? Math.round(((slaTotal - slaBreached) / slaTotal) * 100) : 100 },
    agent_performance: agentStats
  };
}

// --- Export helpers ---

function getTicketsForExport({ from, to, status, ticket_type } = {}) {
  let conditions = ['1=1'];
  const params = [];
  if (from) { conditions.push('created_at >= ?'); params.push(from); }
  if (to) { conditions.push('created_at <= ?'); params.push(to); }
  if (status) { conditions.push('status = ?'); params.push(status); }
  if (ticket_type) { conditions.push('ticket_type = ?'); params.push(ticket_type); }
  return db.prepare(`SELECT * FROM tickets WHERE ${conditions.join(' AND ')} ORDER BY created_at DESC`).all(...params).map(rowToTicket);
}

// --- Reply Templates ---

function getTemplates() {
  return db.prepare('SELECT * FROM reply_templates ORDER BY usage_count DESC').all();
}

function addTemplate({ title, content, category, language, created_by }) {
  const stmt = db.prepare('INSERT INTO reply_templates (title, content, category, language, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)');
  const result = stmt.run(title, content, category || null, language || 'ar', created_by || null, new Date().toISOString());
  return { id: result.lastInsertRowid, title, content, category, language };
}

function updateTemplate(id, updates) {
  const fields = [], values = [];
  for (const [k, v] of Object.entries(updates)) {
    if (['title', 'content', 'category', 'language'].includes(k)) { fields.push(`${k} = ?`); values.push(v); }
  }
  if (fields.length === 0) return null;
  values.push(id);
  db.prepare(`UPDATE reply_templates SET ${fields.join(', ')} WHERE id = ?`).run(...values);
  return db.prepare('SELECT * FROM reply_templates WHERE id = ?').get(id);
}

function deleteTemplate(id) {
  return db.prepare('DELETE FROM reply_templates WHERE id = ?').run(id).changes > 0;
}

function incrementTemplateUsage(id) {
  db.prepare('UPDATE reply_templates SET usage_count = usage_count + 1 WHERE id = ?').run(id);
}

// --- SLA ---

function getSLAConfig() {
  return db.prepare('SELECT * FROM sla_config WHERE active = 1').all();
}

function setSLADeadline(ticket_id, deadline) {
  db.prepare('UPDATE tickets SET sla_deadline = ? WHERE ticket_id = ?').run(deadline, ticket_id);
}

function setFirstResponse(ticket_id) {
  const ticket = stmts.findTicket.get(ticket_id);
  if (ticket && !ticket.first_response_at) {
    db.prepare('UPDATE tickets SET first_response_at = ? WHERE ticket_id = ?').run(new Date().toISOString(), ticket_id);
  }
}

// --- Helper: convert SQLite row (was_escalated: 0/1) to JS object (boolean) ---
function rowToTicket(row) {
  return {
    ...row,
    was_escalated: !!row.was_escalated
  };
}

// ===== ORDERS (received from AlShrouq webhooks) =====

function upsertOrder(order) {
  const existing = db.prepare('SELECT order_id FROM orders WHERE order_id = ?').get(String(order.order_id));
  const now = new Date().toISOString();

  if (existing) {
    const fields = [], values = [];
    const allowed = ['client_order_id','status_id','status_text','branch_id','branch_name','branch_lat','branch_lng',
      'customer_name','customer_phone','customer_address','customer_lat','customer_lng',
      'driver_id','driver_name','driver_phone','driver_lat','driver_lng','value','payment_type','details','deliver_at'];
    for (const key of allowed) {
      if (order[key] !== undefined) { fields.push(`${key} = ?`); values.push(order[key]); }
    }
    fields.push('updated_at = ?'); values.push(now);
    values.push(String(order.order_id));
    db.prepare(`UPDATE orders SET ${fields.join(', ')} WHERE order_id = ?`).run(...values);
  } else {
    db.prepare(`INSERT INTO orders (order_id, client_order_id, status_id, status_text, branch_id, branch_name, branch_lat, branch_lng,
      customer_name, customer_phone, customer_address, customer_lat, customer_lng,
      driver_id, driver_name, driver_phone, driver_lat, driver_lng, value, payment_type, details, deliver_at, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
      String(order.order_id), order.client_order_id||null, order.status_id||null, order.status_text||null,
      order.branch_id||null, order.branch_name||null, order.branch_lat||null, order.branch_lng||null,
      order.customer_name||null, order.customer_phone||null, order.customer_address||null, order.customer_lat||null, order.customer_lng||null,
      order.driver_id||null, order.driver_name||null, order.driver_phone||null, order.driver_lat||null, order.driver_lng||null,
      order.value||null, order.payment_type||null, order.details||null, order.deliver_at||null, now, now
    );
  }
  return getOrder(String(order.order_id));
}

function getOrder(orderId) {
  return db.prepare('SELECT * FROM orders WHERE order_id = ?').get(String(orderId)) || null;
}

function updateOrderStatus(orderId, statusId, statusText) {
  const now = new Date().toISOString();
  db.prepare('UPDATE orders SET status_id = ?, status_text = ?, updated_at = ? WHERE order_id = ?')
    .run(statusId, statusText, now, String(orderId));
  return getOrder(String(orderId));
}

function updateDriverLocation(orderId, driverId, lat, lng) {
  const now = new Date().toISOString();
  // Update current location in orders table
  db.prepare('UPDATE orders SET driver_lat = ?, driver_lng = ?, updated_at = ? WHERE order_id = ?')
    .run(lat, lng, now, String(orderId));
  // Log to history
  db.prepare('INSERT INTO driver_locations (order_id, driver_id, lat, lng, recorded_at) VALUES (?,?,?,?,?)')
    .run(String(orderId), String(driverId), lat, lng, now);
}

function getDriverLocationHistory(orderId, limit = 50) {
  return db.prepare('SELECT * FROM driver_locations WHERE order_id = ? ORDER BY recorded_at DESC LIMIT ?')
    .all(String(orderId), limit);
}

function logWebhook(eventType, payload) {
  db.prepare('INSERT INTO webhook_log (event_type, payload, received_at) VALUES (?,?,?)')
    .run(eventType, JSON.stringify(payload), new Date().toISOString());
}

function getActiveOrders() {
  return db.prepare("SELECT * FROM orders WHERE status_id NOT IN (9, 10) OR status_id IS NULL ORDER BY updated_at DESC").all();
}

module.exports = {
  getTickets, addTicket, findTicket, updateTicket, getTicketsByFilter,
  getConversation, addMessage,
  getStats, getAdvancedStats, getTicketsForExport,
  getTemplates, addTemplate, updateTemplate, deleteTemplate, incrementTemplateUsage,
  getSLAConfig, setSLADeadline, setFirstResponse,
  // Orders & Webhooks
  upsertOrder, getOrder, updateOrderStatus, updateDriverLocation,
  getDriverLocationHistory, logWebhook, getActiveOrders
};
