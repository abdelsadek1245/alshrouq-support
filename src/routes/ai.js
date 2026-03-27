const express = require('express');
const router = express.Router();
const { getAIResponse, getCategoryList } = require('../services/gemini');
const db = require('../db/database');
const { aiLimiter } = require('../middleware/rateLimiter');
const logger = require('../middleware/logger');

// Get available categories for a ticket type
router.get('/categories/:ticket_type', (req, res) => {
  const { ticket_type } = req.params;
  if (!['driver', 'restaurant'].includes(ticket_type)) {
    return res.status(400).json({ success: false, message: 'ticket_type must be "driver" or "restaurant"' });
  }
  const categories = getCategoryList(ticket_type);
  res.json({ success: true, categories });
});

// Chat with AI
router.post('/chat', aiLimiter, async (req, res) => {
  const { ticket_id, message, ticket_context } = req.body;

  if (!ticket_id || !message || !ticket_context) {
    return res.status(400).json({
      success: false,
      message: 'ticket_id, message, and ticket_context are required'
    });
  }

  // Save user message to DB
  db.addMessage(ticket_id, {
    role: 'user',
    content: message,
    timestamp: new Date().toISOString()
  });

  // Get full conversation from DB
  const conversation = db.getConversation(ticket_id);

  // Get AI response
  const aiResponse = await getAIResponse(conversation, ticket_context);

  if (!aiResponse.success) {
    return res.status(500).json({
      success: false,
      message: aiResponse.message
    });
  }

  // Save AI response to DB
  db.addMessage(ticket_id, {
    role: 'assistant',
    content: aiResponse.message,
    timestamp: new Date().toISOString()
  });

  // Update ticket status
  if (aiResponse.should_escalate) {
    db.updateTicket(ticket_id, {
      status: 'escalated',
      was_escalated: true,
      updated_at: new Date().toISOString()
    });
  } else {
    db.updateTicket(ticket_id, {
      status: 'ai_active',
      updated_at: new Date().toISOString()
    });
  }

  res.json({
    success: true,
    ticket_id,
    response: aiResponse.message,
    should_escalate: aiResponse.should_escalate || false,
    conversation_length: conversation.length + 1
  });
});

// Get conversation history
router.get('/chat/:ticket_id', (req, res) => {
  const { ticket_id } = req.params;
  const messages = db.getConversation(ticket_id);
  res.json({
    success: true,
    ticket_id,
    messages
  });
});

module.exports = router;