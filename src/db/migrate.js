/**
 * Migration Script: JSON files → SQLite
 * Migrates tickets, conversations, and users from JSON to SQLite database.
 * Safe to run multiple times — skips existing records.
 * 
 * Usage: node src/db/migrate.js
 */

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '../../data');
const TICKETS_FILE = path.join(DATA_DIR, 'tickets.json');
const CONVERSATIONS_FILE = path.join(DATA_DIR, 'conversations.json');
const USERS_FILE = path.join(DATA_DIR, 'users.json');

// Import SQLite connection (creates tables/indexes automatically)
const db = require('./sqlite');

function loadJSON(filePath) {
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    }
  } catch (e) {
    console.error(`Error loading ${filePath}:`, e.message);
  }
  return null;
}

function migrate() {
  console.log('=== AlShrouq JSON → SQLite Migration ===\n');

  let totalMigrated = { tickets: 0, messages: 0, users: 0 };
  let totalSkipped = { tickets: 0, messages: 0, users: 0 };

  // 1. Migrate Tickets
  const tickets = loadJSON(TICKETS_FILE);
  if (tickets && Array.isArray(tickets)) {
    console.log(`Found ${tickets.length} tickets in JSON...`);
    const insertTicket = db.prepare(`
      INSERT OR IGNORE INTO tickets (ticket_id, order_id, driver_id, restaurant_id, restaurant_name, branch_name, brand_name, ticket_type, category, status, was_escalated, assigned_to, created_at, updated_at, resolved_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const migrateTickets = db.transaction((ticketList) => {
      for (const t of ticketList) {
        const result = insertTicket.run(
          t.ticket_id, t.order_id, t.driver_id || null, t.restaurant_id || null,
          t.restaurant_name || null, t.branch_name || null, t.brand_name || null,
          t.ticket_type, t.category || null, t.status || 'open',
          t.was_escalated ? 1 : 0, t.assigned_to || null,
          t.created_at, t.updated_at, t.resolved_at || null
        );
        if (result.changes > 0) totalMigrated.tickets++;
        else totalSkipped.tickets++;
      }
    });
    migrateTickets(tickets);
    console.log(`  ✅ Migrated: ${totalMigrated.tickets}, Skipped: ${totalSkipped.tickets}\n`);
  } else {
    console.log('No tickets.json found — skipping.\n');
  }

  // 2. Migrate Conversations
  const convos = loadJSON(CONVERSATIONS_FILE);
  if (convos && typeof convos === 'object') {
    const ticketIds = Object.keys(convos);
    const totalMessages = ticketIds.reduce((sum, id) => sum + (convos[id]?.length || 0), 0);
    console.log(`Found ${totalMessages} messages across ${ticketIds.length} conversations...`);

    const insertMsg = db.prepare('INSERT INTO messages (ticket_id, role, content, timestamp) VALUES (?, ?, ?, ?)');
    const checkMsgCount = db.prepare('SELECT COUNT(*) as c FROM messages WHERE ticket_id = ?');

    const migrateMessages = db.transaction(() => {
      for (const ticket_id of ticketIds) {
        const existing = checkMsgCount.get(ticket_id).c;
        if (existing > 0) {
          totalSkipped.messages += convos[ticket_id].length;
          continue;
        }
        for (const msg of convos[ticket_id]) {
          insertMsg.run(ticket_id, msg.role, msg.content, msg.timestamp);
          totalMigrated.messages++;
        }
      }
    });
    migrateMessages();
    console.log(`  ✅ Migrated: ${totalMigrated.messages}, Skipped: ${totalSkipped.messages}\n`);
  } else {
    console.log('No conversations.json found — skipping.\n');
  }

  // 3. Migrate Users
  const users = loadJSON(USERS_FILE);
  if (users && Array.isArray(users)) {
    console.log(`Found ${users.length} users in JSON...`);
    const insertUser = db.prepare(`
      INSERT OR IGNORE INTO users (user_id, username, password_hash, full_name, role, active, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const migrateUsers = db.transaction((userList) => {
      for (const u of userList) {
        const result = insertUser.run(
          u.user_id, u.username, u.password_hash, u.full_name,
          u.role, u.active ? 1 : 0, u.created_at
        );
        if (result.changes > 0) totalMigrated.users++;
        else totalSkipped.users++;
      }
    });
    migrateUsers(users);
    console.log(`  ✅ Migrated: ${totalMigrated.users}, Skipped: ${totalSkipped.users}\n`);
  } else {
    console.log('No users.json found — skipping.\n');
  }

  // Summary
  console.log('=== Migration Complete ===');
  console.log(`Tickets:  ${totalMigrated.tickets} migrated, ${totalSkipped.tickets} skipped`);
  console.log(`Messages: ${totalMigrated.messages} migrated, ${totalSkipped.messages} skipped`);
  console.log(`Users:    ${totalMigrated.users} migrated, ${totalSkipped.users} skipped`);
  console.log(`\nDatabase file: data/alshrouq.db`);
}

migrate();
