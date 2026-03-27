const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const db = require('../db/database');
const { notifyNewTicket } = require('../socket/chat');
const { createTicketLimiter } = require('../middleware/rateLimiter');
const logger = require('../middleware/logger');
const { requireAuth } = require('../middleware/auth');
const { findUserById, ROLES } = require('../db/users');

// Create a new ticket
router.post('/create', createTicketLimiter, (req, res) => {
  const { order_id, driver_id, restaurant_id, branch_name, brand_name, ticket_type, category } = req.body;

  if (!order_id || !ticket_type) {
    return res.status(400).json({ success: false, message: 'order_id and ticket_type are required' });
  }

  const validTypes = ['driver', 'restaurant'];
  if (!validTypes.includes(ticket_type)) {
    return res.status(400).json({ success: false, message: 'ticket_type must be "driver" or "restaurant"' });
  }

  const newTicket = {
    ticket_id: uuidv4(),
    order_id,
    driver_id: driver_id || null,
    restaurant_id: restaurant_id || null,
    branch_name: branch_name || null,
    brand_name: brand_name || null,
    ticket_type,
    category: category || null,
    status: 'open',
    was_escalated: false,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    resolved_at: null
  };

  db.addTicket(newTicket);

  // Set SLA deadline based on config
  const slaConfigs = db.getSLAConfig();
  const isUrgent = ['accident', 'payment'].includes(category);
  const sla = slaConfigs.find(s => s.ticket_type === ticket_type && s.priority === (isUrgent ? 'urgent' : 'normal'));
  if (sla) {
    const deadline = new Date(Date.now() + sla.resolution_time_mins * 60000).toISOString();
    db.setSLADeadline(newTicket.ticket_id, deadline);
    newTicket.sla_deadline = deadline;
  }

  notifyNewTicket(newTicket);
  logger.info('ticket_created', { ip: req.ip, details: { ticket_id: newTicket.ticket_id, type: newTicket.ticket_type, order: newTicket.order_id } });
  res.status(201).json({ success: true, message: 'Ticket created successfully', ticket: newTicket });
});

// Get ticket stats / KPIs (must be before /:ticket_id)
router.get('/stats/summary', (req, res) => {
  const stats = db.getStats();
  res.json({ success: true, stats });
});

// Advanced stats with date filters (auth required)
router.get('/stats/advanced', requireAuth, (req, res) => {
  const { from, to, agent_id } = req.query;
  const stats = db.getAdvancedStats({ from, to, agent_id });
  res.json({ success: true, stats });
});

// Export tickets as CSV
router.get('/export/csv', (req, res) => {
  const { from, to, status, ticket_type } = req.query;
  const tickets = db.getTicketsForExport({ from, to, status, ticket_type });

  const headers = ['ticket_id', 'order_id', 'ticket_type', 'category', 'status', 'driver_id', 'restaurant_id', 'branch_name', 'brand_name', 'was_escalated', 'assigned_to', 'created_at', 'resolved_at', 'sla_deadline'];
  const csv = [headers.join(',')];
  for (const t of tickets) {
    csv.push(headers.map(h => {
      const val = t[h] == null ? '' : String(t[h]);
      return val.includes(',') ? `"${val}"` : val;
    }).join(','));
  }

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename=tickets_export_${new Date().toISOString().slice(0,10)}.csv`);
  res.send('\uFEFF' + csv.join('\n'));
});

// SLA config
router.get('/sla/config', (req, res) => {
  const config = db.getSLAConfig();
  res.json({ success: true, config });
});

// Get all tickets (with optional filters)
// Agents only see tickets assigned to them or matching their cities/areas
router.get('/', requireAuth, (req, res) => {
  const { status, ticket_type, driver_id, order_id, city, area } = req.query;
  let tickets = db.getTickets();

  const userRole = req.user.role;
  const hasViewAll = ROLES[userRole]?.permissions?.includes('view_all_tickets');

  // Agents and team leaders: only see their assigned tickets
  if (!hasViewAll) {
    const user = findUserById(req.user.user_id);
    if (user) {
      let cities, areas, brands;
      try { cities = JSON.parse(user.assigned_cities || '[]'); } catch { cities = []; }
      try { areas = JSON.parse(user.assigned_areas || '[]'); } catch { areas = []; }
      try { brands = JSON.parse(user.assigned_brands || '[]'); } catch { brands = []; }

      // No assignments at all → show all tickets
      const hasAnyAssignment = cities.length > 0 || areas.length > 0 || brands.length > 0;

      if (hasAnyAssignment) {
        const normalize = s => (s || '').trim().toLowerCase();
        const normCities = cities.map(normalize);
        const normAreas = areas.map(normalize);
        const normBrands = brands.map(normalize);

        tickets = tickets.filter(t => {
          // Directly assigned to this agent
          if (t.assigned_to === req.user.user_id) return true;
          // Match by city/area
          if (t.city && normCities.includes(normalize(t.city))) return true;
          if (t.area && normAreas.includes(normalize(t.area))) return true;
          // Match by brand
          if (t.brand_name && normBrands.includes(normalize(t.brand_name))) return true;
          return false;
        });
      }
    }
  }

  if (status) tickets = tickets.filter(t => t.status === status);
  if (ticket_type) tickets = tickets.filter(t => t.ticket_type === ticket_type);
  if (driver_id) tickets = tickets.filter(t => t.driver_id === driver_id);
  if (order_id) tickets = tickets.filter(t => t.order_id === order_id);
  if (city) tickets = tickets.filter(t => (t.city || '').toLowerCase() === city.toLowerCase());
  if (area) tickets = tickets.filter(t => (t.area || '').toLowerCase() === area.toLowerCase());

  res.json({ success: true, total: tickets.length, tickets });
});

// Get a ticket by ID
router.get('/:ticket_id', (req, res) => {
  const ticket = db.findTicket(req.params.ticket_id);
  if (!ticket) return res.status(404).json({ success: false, message: 'Ticket not found' });
  res.json({ success: true, ticket });
});

// Update ticket status
router.patch('/:ticket_id/status', (req, res) => {
  const ticket = db.findTicket(req.params.ticket_id);
  if (!ticket) return res.status(404).json({ success: false, message: 'Ticket not found' });

  const { status } = req.body;
  const validStatuses = ['open', 'ai_active', 'escalated', 'closed'];
  if (!validStatuses.includes(status)) {
    return res.status(400).json({ success: false, message: 'Invalid status. Must be: open, ai_active, escalated, or closed' });
  }

  const updates = {
    status,
    updated_at: new Date().toISOString()
  };

  if (status === 'escalated') updates.was_escalated = true;
  if (status === 'closed') updates.resolved_at = new Date().toISOString();

  const updated = db.updateTicket(req.params.ticket_id, updates);
  logger.info('ticket_status_changed', { ip: req.ip, details: { ticket_id: req.params.ticket_id, new_status: status } });
  res.json({ success: true, message: 'Ticket status updated', ticket: updated });
});

module.exports = router;