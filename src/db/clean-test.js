const db = require('./sqlite');
db.exec("DELETE FROM messages WHERE ticket_id IN (SELECT ticket_id FROM tickets WHERE order_id LIKE 'V3-TEST%')");
db.exec("DELETE FROM tickets WHERE order_id LIKE 'V3-TEST%'");
console.log('Remaining:', db.prepare('SELECT COUNT(*) as c FROM tickets').get());
