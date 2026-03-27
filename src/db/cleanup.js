const db = require('./sqlite');

console.log('Before cleanup:');
console.log('Tickets:', db.prepare('SELECT COUNT(*) as c FROM tickets').get().c);
console.log('Messages:', db.prepare('SELECT COUNT(*) as c FROM messages').get().c);

// Delete test messages first (FK constraint), then tickets
const cleanup = db.transaction(() => {
  db.prepare("DELETE FROM messages WHERE content LIKE 'رسالة تجريبية%'").run();
  db.prepare("DELETE FROM messages WHERE ticket_id IN (SELECT ticket_id FROM tickets WHERE order_id LIKE 'ORD-%' OR order_id LIKE 'TEST-%')").run();
  db.prepare("DELETE FROM tickets WHERE order_id LIKE 'ORD-%'").run();
  db.prepare("DELETE FROM tickets WHERE order_id LIKE 'TEST-%'").run();
});
cleanup();

console.log('\nAfter cleanup:');
console.log('Tickets:', db.prepare('SELECT COUNT(*) as c FROM tickets').get().c);
console.log('Messages:', db.prepare('SELECT COUNT(*) as c FROM messages').get().c);
