/**
 * Performance Test: Bulk insert 50,000 tickets + queries
 * Tests SQLite performance at target scale.
 * 
 * Usage: node src/db/perf-test.js
 */

const db = require('./sqlite');
const { v4: uuidv4 } = require('uuid');

const TICKET_COUNT = 50000;
const MESSAGES_PER_TICKET = 3;

const statuses = ['open', 'ai_active', 'escalated', 'closed'];
const types = ['driver', 'restaurant'];
const categories_driver = ['مشكلة في التطبيق', 'مشكلة في الدفع', 'حادث أو طوارئ', 'مشكلة في الطلب', 'مشكلة في التوصيل', 'استفسار عام', 'مشكلة في الحساب'];
const categories_restaurant = ['مشكلة في الطلبات', 'مشكلة في التابلت', 'مشكلة في الدفع', 'مشكلة في القائمة', 'مشكلة في التوصيل', 'استفسار عام'];

function randomItem(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomDate(daysBack = 90) {
  const d = new Date();
  d.setDate(d.getDate() - Math.floor(Math.random() * daysBack));
  d.setHours(Math.floor(Math.random() * 24), Math.floor(Math.random() * 60));
  return d.toISOString();
}

console.log(`=== Performance Test: ${TICKET_COUNT.toLocaleString()} Tickets ===\n`);

// 1. Bulk Insert Tickets
console.log('1. Inserting tickets...');
let start = Date.now();

const insertTicket = db.prepare(`
  INSERT INTO tickets (ticket_id, order_id, driver_id, restaurant_id, restaurant_name, branch_name, brand_name, ticket_type, category, status, was_escalated, assigned_to, created_at, updated_at, resolved_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const insertMsg = db.prepare('INSERT INTO messages (ticket_id, role, content, timestamp) VALUES (?, ?, ?, ?)');

const bulkInsert = db.transaction(() => {
  for (let i = 0; i < TICKET_COUNT; i++) {
    const ticketId = uuidv4();
    const type = randomItem(types);
    const status = randomItem(statuses);
    const created = randomDate();
    
    insertTicket.run(
      ticketId,
      `ORD-${100000 + i}`,
      type === 'driver' ? `DRV-${1000 + (i % 500)}` : null,
      type === 'restaurant' ? `REST-${100 + (i % 200)}` : null,
      type === 'restaurant' ? `مطعم ${i % 200}` : null,
      type === 'restaurant' ? `فرع ${i % 50}` : null,
      type === 'restaurant' ? `براند ${i % 30}` : null,
      type,
      type === 'driver' ? randomItem(categories_driver) : randomItem(categories_restaurant),
      status,
      status === 'escalated' ? 1 : 0,
      status === 'escalated' ? 'ahmed_agent' : null,
      created,
      created,
      status === 'closed' ? new Date(new Date(created).getTime() + 3600000).toISOString() : null
    );

    // Add messages for each ticket
    for (let j = 0; j < MESSAGES_PER_TICKET; j++) {
      const role = j % 2 === 0 ? 'user' : 'assistant';
      insertMsg.run(ticketId, role, `رسالة تجريبية ${j + 1} للتذكرة`, created);
    }
  }
});

bulkInsert();
let elapsed = Date.now() - start;
console.log(`   ✅ Inserted ${TICKET_COUNT.toLocaleString()} tickets + ${(TICKET_COUNT * MESSAGES_PER_TICKET).toLocaleString()} messages in ${elapsed}ms`);
console.log(`   Rate: ${Math.round(TICKET_COUNT / (elapsed / 1000)).toLocaleString()} tickets/sec\n`);

// 2. Query: Get all tickets
console.log('2. SELECT all tickets...');
start = Date.now();
const allTickets = db.prepare('SELECT * FROM tickets ORDER BY created_at DESC').all();
elapsed = Date.now() - start;
console.log(`   ✅ Fetched ${allTickets.length.toLocaleString()} tickets in ${elapsed}ms\n`);

// 3. Query: Filter by status
console.log('3. Filter by status (open)...');
start = Date.now();
const openTickets = db.prepare('SELECT * FROM tickets WHERE status = ?').all('open');
elapsed = Date.now() - start;
console.log(`   ✅ Found ${openTickets.length.toLocaleString()} open tickets in ${elapsed}ms\n`);

// 4. Query: Filter by type + status (compound index)
console.log('4. Filter by type+status (driver, escalated)...');
start = Date.now();
const driverEscalated = db.prepare('SELECT * FROM tickets WHERE ticket_type = ? AND status = ?').all('driver', 'escalated');
elapsed = Date.now() - start;
console.log(`   ✅ Found ${driverEscalated.length.toLocaleString()} driver escalated tickets in ${elapsed}ms\n`);

// 5. Query: Stats (KPIs)
console.log('5. Stats / KPIs...');
start = Date.now();
const total = db.prepare('SELECT COUNT(*) as c FROM tickets').get().c;
const open = db.prepare("SELECT COUNT(*) as c FROM tickets WHERE status = 'open'").get().c;
const escalated = db.prepare("SELECT COUNT(*) as c FROM tickets WHERE status = 'escalated'").get().c;
const closed = db.prepare("SELECT COUNT(*) as c FROM tickets WHERE status = 'closed'").get().c;
const aiResolved = db.prepare("SELECT COUNT(*) as c FROM tickets WHERE status = 'closed' AND was_escalated = 0").get().c;
elapsed = Date.now() - start;
console.log(`   ✅ Stats computed in ${elapsed}ms`);
console.log(`   Total: ${total.toLocaleString()}, Open: ${open.toLocaleString()}, Escalated: ${escalated.toLocaleString()}, Closed: ${closed.toLocaleString()}, AI Resolved: ${aiResolved.toLocaleString()}\n`);

// 6. Query: Search by order_id
console.log('6. Search by order_id...');
start = Date.now();
const found = db.prepare('SELECT * FROM tickets WHERE order_id = ?').get('ORD-125000');
elapsed = Date.now() - start;
console.log(`   ✅ Found ticket in ${elapsed}ms — ${found ? found.ticket_id : 'Not found'}\n`);

// 7. Query: Get conversation for specific ticket
console.log('7. Get conversation...');
start = Date.now();
const ticketId = allTickets[0].ticket_id;
const msgs = db.prepare('SELECT * FROM messages WHERE ticket_id = ? ORDER BY timestamp ASC').all(ticketId);
elapsed = Date.now() - start;
console.log(`   ✅ Got ${msgs.length} messages in ${elapsed}ms\n`);

// 8. Database size
const fs = require('fs');
const path = require('path');
const dbFile = path.join(__dirname, '../../data/alshrouq.db');
const sizeBytes = fs.statSync(dbFile).size;
const sizeMB = (sizeBytes / 1024 / 1024).toFixed(1);
console.log(`8. Database file size: ${sizeMB} MB\n`);

console.log('=== Performance Test Complete ===');

// Cleanup: remove test data (messages first due to FK)
console.log('\nCleaning up test data...');
start = Date.now();
db.prepare("DELETE FROM messages WHERE content LIKE 'رسالة تجريبية%'").run();
db.prepare("DELETE FROM tickets WHERE order_id LIKE 'ORD-%'").run();
db.prepare("DELETE FROM tickets WHERE order_id LIKE 'TEST-%'").run();
db.prepare("DELETE FROM messages WHERE ticket_id NOT IN (SELECT ticket_id FROM tickets)").run();
elapsed = Date.now() - start;
console.log(`✅ Cleanup done in ${elapsed}ms`);

const remaining = db.prepare('SELECT COUNT(*) as c FROM tickets').get().c;
console.log(`Remaining tickets: ${remaining} (original data preserved)`);
