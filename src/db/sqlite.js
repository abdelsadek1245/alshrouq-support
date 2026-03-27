const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DB_DIR = path.join(__dirname, '../../data');
const DB_FILE = path.join(DB_DIR, 'alshrouq.db');

if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}

const db = new Database(DB_FILE);

// Performance settings for high-volume usage
db.pragma('journal_mode = WAL');      // Write-Ahead Logging — better concurrent reads
db.pragma('synchronous = NORMAL');    // Good balance of safety and speed
db.pragma('cache_size = -64000');     // 64MB cache
db.pragma('busy_timeout = 5000');     // Wait 5s if DB is locked

// ===== CREATE TABLES =====
db.exec(`
  CREATE TABLE IF NOT EXISTS tickets (
    ticket_id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL,
    driver_id TEXT,
    restaurant_id TEXT,
    restaurant_name TEXT,
    branch_name TEXT,
    brand_name TEXT,
    ticket_type TEXT NOT NULL CHECK(ticket_type IN ('driver', 'restaurant')),
    category TEXT,
    status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'ai_active', 'escalated', 'closed')),
    was_escalated INTEGER NOT NULL DEFAULT 0,
    assigned_to TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    resolved_at TEXT
  );

  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ticket_id TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('user', 'assistant', 'agent')),
    content TEXT NOT NULL,
    timestamp TEXT NOT NULL,
    FOREIGN KEY (ticket_id) REFERENCES tickets(ticket_id)
  );

  CREATE TABLE IF NOT EXISTS users (
    user_id TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('agent', 'team_leader', 'asst_ops_manager', 'ops_manager', 'admin')),
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );
`);

// ===== INDEXES for fast queries on 50K+ records =====
db.exec(`
  CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets(status);
  CREATE INDEX IF NOT EXISTS idx_tickets_type ON tickets(ticket_type);
  CREATE INDEX IF NOT EXISTS idx_tickets_order ON tickets(order_id);
  CREATE INDEX IF NOT EXISTS idx_tickets_driver ON tickets(driver_id);
  CREATE INDEX IF NOT EXISTS idx_tickets_restaurant ON tickets(restaurant_id);
  CREATE INDEX IF NOT EXISTS idx_tickets_created ON tickets(created_at);
  CREATE INDEX IF NOT EXISTS idx_tickets_assigned ON tickets(assigned_to);
  CREATE INDEX IF NOT EXISTS idx_tickets_status_type ON tickets(status, ticket_type);

  CREATE INDEX IF NOT EXISTS idx_messages_ticket ON messages(ticket_id);
  CREATE INDEX IF NOT EXISTS idx_messages_ticket_ts ON messages(ticket_id, timestamp);

  CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
  CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
`);

// ===== SLA COLUMNS (add if not exist) =====
try { db.exec("ALTER TABLE tickets ADD COLUMN sla_deadline TEXT"); } catch(e) {}
try { db.exec("ALTER TABLE tickets ADD COLUMN first_response_at TEXT"); } catch(e) {}

// ===== REPLY TEMPLATES TABLE =====
db.exec(`
  CREATE TABLE IF NOT EXISTS reply_templates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    category TEXT,
    language TEXT DEFAULT 'ar',
    usage_count INTEGER DEFAULT 0,
    created_by TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_templates_cat ON reply_templates(category);
`);

// ===== SLA CONFIG TABLE =====
db.exec(`
  CREATE TABLE IF NOT EXISTS sla_config (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ticket_type TEXT NOT NULL,
    priority TEXT NOT NULL DEFAULT 'normal',
    response_time_mins INTEGER NOT NULL DEFAULT 30,
    resolution_time_mins INTEGER NOT NULL DEFAULT 240,
    active INTEGER DEFAULT 1
  );
`);

// Seed default SLA config
const slaCount = db.prepare('SELECT COUNT(*) as c FROM sla_config').get().c;
if (slaCount === 0) {
  db.exec(`
    INSERT INTO sla_config (ticket_type, priority, response_time_mins, resolution_time_mins) VALUES
    ('driver', 'normal', 15, 120),
    ('driver', 'urgent', 5, 60),
    ('restaurant', 'normal', 30, 240),
    ('restaurant', 'urgent', 10, 120);
  `);
}

// ===== ORDERS TABLE (received from AlShrouq webhooks) =====
db.exec(`
  CREATE TABLE IF NOT EXISTS orders (
    order_id TEXT PRIMARY KEY,
    client_order_id TEXT,
    status_id INTEGER,
    status_text TEXT,
    branch_id TEXT,
    branch_name TEXT,
    branch_lat REAL,
    branch_lng REAL,
    customer_name TEXT,
    customer_phone TEXT,
    customer_address TEXT,
    customer_lat REAL,
    customer_lng REAL,
    driver_id TEXT,
    driver_name TEXT,
    driver_phone TEXT,
    driver_lat REAL,
    driver_lng REAL,
    value REAL,
    payment_type INTEGER,
    details TEXT,
    deliver_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status_id);
  CREATE INDEX IF NOT EXISTS idx_orders_driver ON orders(driver_id);
  CREATE INDEX IF NOT EXISTS idx_orders_client ON orders(client_order_id);
  CREATE INDEX IF NOT EXISTS idx_orders_updated ON orders(updated_at);
`);

// ===== DRIVER LOCATIONS LOG (GPS tracking history) =====
db.exec(`
  CREATE TABLE IF NOT EXISTS driver_locations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id TEXT NOT NULL,
    driver_id TEXT NOT NULL,
    lat REAL NOT NULL,
    lng REAL NOT NULL,
    recorded_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (order_id) REFERENCES orders(order_id)
  );

  CREATE INDEX IF NOT EXISTS idx_driverloc_order ON driver_locations(order_id);
  CREATE INDEX IF NOT EXISTS idx_driverloc_driver ON driver_locations(driver_id);
  CREATE INDEX IF NOT EXISTS idx_driverloc_time ON driver_locations(recorded_at);
`);

// ===== WEBHOOK LOG (audit trail) =====
db.exec(`
  CREATE TABLE IF NOT EXISTS webhook_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_type TEXT NOT NULL,
    payload TEXT,
    received_at TEXT NOT NULL DEFAULT (datetime('now')),
    processed INTEGER DEFAULT 1
  );

  CREATE INDEX IF NOT EXISTS idx_webhook_type ON webhook_log(event_type);
  CREATE INDEX IF NOT EXISTS idx_webhook_time ON webhook_log(received_at);
`);

// ===== CITY/AREA ROUTING COLUMNS =====
// Users: assigned_cities and assigned_areas (JSON arrays)
try { db.exec("ALTER TABLE users ADD COLUMN assigned_cities TEXT DEFAULT '[]'"); } catch(e) {}
try { db.exec("ALTER TABLE users ADD COLUMN assigned_areas TEXT DEFAULT '[]'"); } catch(e) {}
// Tickets: city and area (from order data)
try { db.exec("ALTER TABLE tickets ADD COLUMN city TEXT"); } catch(e) {}
try { db.exec("ALTER TABLE tickets ADD COLUMN area TEXT"); } catch(e) {}
db.exec(`
  CREATE INDEX IF NOT EXISTS idx_tickets_city ON tickets(city);
  CREATE INDEX IF NOT EXISTS idx_tickets_area ON tickets(area);
`);

// ===== CITIES TABLE (managed list of cities for routing) =====
db.exec(`
  CREATE TABLE IF NOT EXISTS cities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name_ar TEXT NOT NULL,
    name_en TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE UNIQUE INDEX IF NOT EXISTS idx_cities_name_ar ON cities(name_ar);
  CREATE UNIQUE INDEX IF NOT EXISTS idx_cities_name_en ON cities(name_en);
`);

// ===== BRANDS TABLE (managed list of brands for assignment) =====
db.exec(`
  CREATE TABLE IF NOT EXISTS brands (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name_ar TEXT NOT NULL,
    name_en TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE UNIQUE INDEX IF NOT EXISTS idx_brands_name_ar ON brands(name_ar);
  CREATE UNIQUE INDEX IF NOT EXISTS idx_brands_name_en ON brands(name_en);
`);

// Users: assigned_brands (JSON array) — migration
try { db.exec("ALTER TABLE users ADD COLUMN assigned_brands TEXT DEFAULT '[]'"); } catch(e) {}

// ===== ROLES TABLE (dynamic role management) =====
db.exec(`
  CREATE TABLE IF NOT EXISTS roles (
    key TEXT PRIMARY KEY,
    label TEXT NOT NULL,
    label_ar TEXT NOT NULL,
    level INTEGER NOT NULL DEFAULT 1,
    permissions TEXT NOT NULL DEFAULT '[]',
    is_system INTEGER NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

// Seed default roles if table is empty
const rolesCount = db.prepare('SELECT COUNT(*) as c FROM roles').get().c;
if (rolesCount === 0) {
  const seedRoles = db.prepare('INSERT INTO roles (key, label, label_ar, level, permissions, is_system) VALUES (?, ?, ?, ?, ?, ?)');
  const seedMany = db.transaction((roles) => {
    for (const r of roles) seedRoles.run(r.key, r.label, r.label_ar, r.level, JSON.stringify(r.permissions), r.is_system ? 1 : 0);
  });
  seedMany([
    { key: 'agent', label: 'Agent', label_ar: 'أجنت', level: 1, permissions: ['view_assigned_tickets', 'reply', 'close_ticket'], is_system: true },
    { key: 'key_account', label: 'Key Account', label_ar: 'كي أكونت', level: 2, permissions: ['view_assigned_tickets', 'reply', 'close_ticket', 'escalate', 'reopen', 'view_stats', 'view_team_tickets'], is_system: false },
    { key: 'team_leader', label: 'Team Leader', label_ar: 'تيم ليدر', level: 2, permissions: ['view_assigned_tickets', 'reply', 'close_ticket', 'escalate', 'reopen', 'view_stats', 'view_team_tickets'], is_system: true },
    { key: 'asst_ops_manager', label: 'Asst. Operations Manager', label_ar: 'مساعد مدير التشغيل', level: 3, permissions: ['view_all_tickets', 'reply', 'close_ticket', 'escalate', 'reopen', 'view_stats', 'assign_ticket'], is_system: true },
    { key: 'ops_manager', label: 'Operations Manager', label_ar: 'مدير التشغيل', level: 4, permissions: ['view_all_tickets', 'reply', 'close_ticket', 'escalate', 'reopen', 'view_stats', 'assign_ticket', 'manage_agents', 'view_reports'], is_system: true },
    { key: 'admin', label: 'Admin', label_ar: 'أدمن', level: 5, permissions: ['view_all_tickets', 'reply', 'close_ticket', 'escalate', 'reopen', 'view_stats', 'assign_ticket', 'manage_agents', 'view_reports', 'delete_ticket', 'manage_roles'], is_system: true },
  ]);
}

// ===== MIGRATE: Remove CHECK constraint on role column =====
(function migrateRemoveRoleCheck() {
  const info = db.prepare("SELECT sql FROM sqlite_master WHERE name='users'").get();
  if (info && info.sql.includes('CHECK(role')) {
    db.exec('PRAGMA foreign_keys=OFF');
    db.exec('BEGIN TRANSACTION');
    try {
      db.exec(`
        CREATE TABLE users_new (
          user_id TEXT PRIMARY KEY,
          username TEXT NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          full_name TEXT NOT NULL,
          role TEXT NOT NULL,
          active INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL,
          assigned_cities TEXT DEFAULT '[]',
          assigned_areas TEXT DEFAULT '[]'
        );
      `);
      db.exec('INSERT INTO users_new SELECT user_id, username, password_hash, full_name, role, active, created_at, assigned_cities, assigned_areas FROM users');
      db.exec('DROP TABLE users');
      db.exec('ALTER TABLE users_new RENAME TO users');
      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
        CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
      `);
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      console.error('Role CHECK removal migration failed:', e.message);
    }
    db.exec('PRAGMA foreign_keys=ON');
  }
})();

module.exports = db;
