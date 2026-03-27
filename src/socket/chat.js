const { getAIResponse } = require('../services/gemini');
const db = require('../db/database');

let ioInstance = null;

function setupSocket(io) {
  ioInstance = io;

  io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    // ===== Dashboard joins a special room =====
    socket.on('join_dashboard', (data) => {
      socket.join('dashboard');
      // If agent has user_id, join their personal room for targeted notifications
      if (data && data.user_id) {
        socket.join('agent_' + data.user_id);
        console.log(`Agent ${data.user_id} joined personal room`);
      }
      console.log(`Dashboard joined: ${socket.id}`);
    });

    // Join a ticket room for real-time updates
    socket.on('join_ticket', (ticket_id) => {
      socket.join(ticket_id);
      console.log(`Socket ${socket.id} joined ticket ${ticket_id}`);

      // Send existing conversation history
      const messages = db.getConversation(ticket_id);
      socket.emit('conversation_history', { ticket_id, messages });
    });

    // Handle new chat message
    socket.on('send_message', async (data) => {
      const { ticket_id, message, ticket_context } = data;

      if (!ticket_id || !message || !ticket_context) {
        socket.emit('error_msg', { message: 'Missing required data' });
        return;
      }

      // Save user message
      const userMsg = {
        role: 'user',
        content: message,
        timestamp: new Date().toISOString()
      };
      db.addMessage(ticket_id, userMsg);

      // Broadcast user message to the ticket room
      io.to(ticket_id).emit('new_message', { ticket_id, ...userMsg });

      // Notify dashboard of new message
      io.to('dashboard').emit('dashboard_new_message', { ticket_id, ...userMsg });

      // Update ticket status to ai_active
      db.updateTicket(ticket_id, {
        status: 'ai_active',
        updated_at: new Date().toISOString()
      });

      // Get AI response
      const conversation = db.getConversation(ticket_id);
      const aiResponse = await getAIResponse(conversation, ticket_context);

      if (aiResponse.success) {
        const aiMsg = {
          role: 'assistant',
          content: aiResponse.message,
          timestamp: new Date().toISOString()
        };
        db.addMessage(ticket_id, aiMsg);
        io.to(ticket_id).emit('new_message', { ticket_id, ...aiMsg });
        io.to('dashboard').emit('dashboard_new_message', { ticket_id, ...aiMsg });

        // Auto-escalate if AI detects it should
        if (aiResponse.should_escalate) {
          db.updateTicket(ticket_id, {
            status: 'escalated',
            was_escalated: true,
            updated_at: new Date().toISOString()
          });
          io.to(ticket_id).emit('ticket_escalated', {
            ticket_id,
            message: 'Ticket has been escalated to a support agent.'
          });
          io.to('dashboard').emit('dashboard_ticket_updated', { ticket_id, status: 'escalated' });
        } else {
          io.to('dashboard').emit('dashboard_ticket_updated', { ticket_id, status: 'ai_active' });
        }
      } else {
        socket.emit('error_msg', { message: aiResponse.message });
      }
    });

    // Agent sends a reply from the dashboard
    socket.on('agent_reply', (data) => {
      const { ticket_id, message } = data;
      if (!ticket_id || !message) return;

      // Record first agent response time for SLA
      db.setFirstResponse(ticket_id);

      const agentMsg = {
        role: 'agent',
        content: message,
        timestamp: new Date().toISOString()
      };
      db.addMessage(ticket_id, agentMsg);

      // Broadcast to ticket room (so user sees the reply in real-time)
      io.to(ticket_id).emit('new_message', { ticket_id, ...agentMsg });
      // Notify dashboard too
      io.to('dashboard').emit('dashboard_new_message', { ticket_id, ...agentMsg });
    });

    // User manually requests escalation
    socket.on('request_escalation', (data) => {
      const { ticket_id } = data;
      if (!ticket_id) return;

      db.updateTicket(ticket_id, {
        status: 'escalated',
        was_escalated: true,
        updated_at: new Date().toISOString()
      });
      io.to(ticket_id).emit('ticket_escalated', {
        ticket_id,
        message: 'Ticket has been escalated to a support agent.'
      });
      io.to('dashboard').emit('dashboard_ticket_updated', { ticket_id, status: 'escalated' });
    });

    // Close ticket
    socket.on('close_ticket', (data) => {
      const { ticket_id } = data;
      if (!ticket_id) return;

      db.updateTicket(ticket_id, {
        status: 'closed',
        resolved_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      });
      io.to(ticket_id).emit('ticket_closed', { ticket_id });
      io.to('dashboard').emit('dashboard_ticket_updated', { ticket_id, status: 'closed' });
    });

    socket.on('disconnect', () => {
      console.log('User disconnected:', socket.id);
    });
  });
}

// Helper: notify dashboard when a ticket is created via REST API
function notifyNewTicket(ticket) {
  if (ioInstance) {
    ioInstance.to('dashboard').emit('dashboard_new_ticket', ticket);
  }
}

module.exports = { setupSocket, notifyNewTicket };
