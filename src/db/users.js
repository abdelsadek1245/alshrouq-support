const db = require('./sqlite');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

// ===== ROLE DEFINITIONS (loaded from DB) =====
const ALL_PERMISSIONS = [
  { key: 'view_assigned_tickets', label: 'View Assigned Tickets', label_ar: 'عرض التيكيتس المعيّنة' },
  { key: 'view_all_tickets', label: 'View All Tickets', label_ar: 'عرض جميع التيكيتس' },
  { key: 'view_team_tickets', label: 'View Team Tickets', label_ar: 'عرض تيكيتس الفريق' },
  { key: 'reply', label: 'Reply to Tickets', label_ar: 'الرد على التيكيتس' },
  { key: 'close_ticket', label: 'Close Tickets', label_ar: 'إغلاق التيكيتس' },
  { key: 'escalate', label: 'Escalate Tickets', label_ar: 'تصعيد التيكيتس' },
  { key: 'reopen', label: 'Reopen Tickets', label_ar: 'إعادة فتح التيكيتس' },
  { key: 'view_stats', label: 'View Statistics', label_ar: 'عرض الإحصائيات' },
  { key: 'assign_ticket', label: 'Assign Tickets', label_ar: 'تعيين التيكيتس' },
  { key: 'manage_agents', label: 'Manage Users', label_ar: 'إدارة المستخدمين' },
  { key: 'view_reports', label: 'View Reports & Logs', label_ar: 'عرض التقارير والسجلات' },
  { key: 'delete_ticket', label: 'Delete Tickets', label_ar: 'حذف التيكيتس' },
  { key: 'manage_roles', label: 'Manage Roles', label_ar: 'إدارة الأدوار' },
];

const ROLES = {};

function loadRolesFromDB() {
  const rows = db.prepare('SELECT * FROM roles WHERE active = 1 ORDER BY level ASC').all();
  // Clear existing keys
  for (const k of Object.keys(ROLES)) delete ROLES[k];
  for (const r of rows) {
    ROLES[r.key] = {
      level: r.level,
      label: r.label,
      label_ar: r.label_ar,
      permissions: JSON.parse(r.permissions || '[]'),
      is_system: !!r.is_system
    };
  }
  return ROLES;
}

// Load on startup
loadRolesFromDB();

// ===== PREPARED STATEMENTS =====
const stmts = {
  getAll: db.prepare('SELECT * FROM users ORDER BY created_at ASC'),
  findById: db.prepare('SELECT * FROM users WHERE user_id = ?'),
  findByUsername: db.prepare('SELECT * FROM users WHERE username = ?'),
  insert: db.prepare('INSERT INTO users (user_id, username, password_hash, full_name, role, active, assigned_cities, assigned_areas, assigned_brands, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'),
  deleteUser: db.prepare('DELETE FROM users WHERE user_id = ?'),
  countAll: db.prepare('SELECT COUNT(*) as c FROM users'),
  getActiveAgents: db.prepare("SELECT * FROM users WHERE active = 1 AND role IN (SELECT key FROM roles WHERE level <= 2 AND active = 1) ORDER BY created_at ASC"),
};

// ===== CRUD =====

function getUsers() {
  return stmts.getAll.all().map(safeUser);
}

function findUserById(user_id) {
  return stmts.findById.get(user_id) || null;
}

function findUserByUsername(username) {
  return stmts.findByUsername.get(username) || null;
}

async function createUser({ username, password, full_name, role, assigned_cities, assigned_areas, assigned_brands }) {
  if (stmts.findByUsername.get(username)) {
    return { error: 'Username already exists' };
  }

  if (!ROLES[role]) {
    return { error: 'Invalid role' };
  }

  const salt = await bcrypt.genSalt(10);
  const password_hash = await bcrypt.hash(password, salt);

  const user = {
    user_id: uuidv4(),
    username,
    password_hash,
    full_name,
    role,
    active: 1,
    assigned_cities: JSON.stringify(assigned_cities || []),
    assigned_areas: JSON.stringify(assigned_areas || []),
    assigned_brands: JSON.stringify(assigned_brands || []),
    created_at: new Date().toISOString()
  };

  stmts.insert.run(user.user_id, user.username, user.password_hash, user.full_name, user.role, user.active, user.assigned_cities, user.assigned_areas, user.assigned_brands, user.created_at);
  return { user: safeUser(user) };
}

async function verifyPassword(username, password) {
  const user = stmts.findByUsername.get(username);
  if (!user || !user.active) return null;

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) return null;

  return safeUser(user);
}

async function updateUser(user_id, updates) {
  const existing = stmts.findById.get(user_id);
  if (!existing) return null;

  // If password is being updated, hash it
  if (updates.password) {
    const salt = await bcrypt.genSalt(10);
    updates.password_hash = await bcrypt.hash(updates.password, salt);
    delete updates.password;
  }

  // Don't allow changing user_id or username
  delete updates.user_id;
  delete updates.username;

  // JSON-encode array fields
  if (Array.isArray(updates.assigned_cities)) {
    updates.assigned_cities = JSON.stringify(updates.assigned_cities);
  }
  if (Array.isArray(updates.assigned_areas)) {
    updates.assigned_areas = JSON.stringify(updates.assigned_areas);
  }
  if (Array.isArray(updates.assigned_brands)) {
    updates.assigned_brands = JSON.stringify(updates.assigned_brands);
  }

  const fields = [];
  const values = [];
  for (const [key, val] of Object.entries(updates)) {
    fields.push(`${key} = ?`);
    values.push(val);
  }
  if (fields.length === 0) return safeUser(existing);

  values.push(user_id);
  db.prepare(`UPDATE users SET ${fields.join(', ')} WHERE user_id = ?`).run(...values);

  return safeUser(stmts.findById.get(user_id));
}

function deleteUser(user_id) {
  const result = stmts.deleteUser.run(user_id);
  return result.changes > 0;
}

// ===== SEED DEFAULT ADMIN =====
async function seedDefaultAdmin() {
  const count = stmts.countAll.get().c;
  if (count === 0) {
    await createUser({
      username: 'admin',
      password: 'admin123',
      full_name: 'System Admin',
      role: 'admin'
    });
    console.log('Default admin created: admin / admin123');
  }
}

// ===== Helper: remove password_hash from user object =====
// ===== AUTO-ROUTING: find best agent for a city/area =====
function findAgentForRouting(city, area) {
  const agents = stmts.getActiveAgents.all();

  for (const agent of agents) {
    const cities = parseCitiesAreas(agent.assigned_cities);
    const areas = parseCitiesAreas(agent.assigned_areas);

    // Exact area match (most specific)
    if (area && areas.length > 0 && areas.some(a => normalize(a) === normalize(area))) {
      return safeUser(agent);
    }
  }

  // Fallback: match by city only
  for (const agent of agents) {
    const cities = parseCitiesAreas(agent.assigned_cities);
    if (city && cities.length > 0 && cities.some(c => normalize(c) === normalize(city))) {
      return safeUser(agent);
    }
  }

  return null; // No matching agent
}

function parseCitiesAreas(jsonStr) {
  try { return JSON.parse(jsonStr || '[]'); } catch { return []; }
}

function normalize(str) {
  return (str || '').trim().toLowerCase();
}

function safeUser(u) {
  const { password_hash, ...safe } = u;
  // Convert active from 0/1 to boolean
  safe.active = !!safe.active;
  // Parse JSON arrays
  safe.assigned_cities = parseCitiesAreas(safe.assigned_cities);
  safe.assigned_areas = parseCitiesAreas(safe.assigned_areas);
  safe.assigned_brands = parseCitiesAreas(safe.assigned_brands);
  return safe;
}

module.exports = {
  ROLES,
  getUsers,
  findUserById,
  findUserByUsername,
  createUser,
  verifyPassword,
  updateUser,
  deleteUser,
  seedDefaultAdmin,
  findAgentForRouting,
  loadRolesFromDB,
  ALL_PERMISSIONS
};
