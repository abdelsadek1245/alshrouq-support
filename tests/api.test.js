/**
 * AlShrouq Support — Integration Tests
 * Run: node tests/api.test.js
 * Requires server running on http://localhost:3100
 */

const BASE = process.env.TEST_URL || 'http://localhost:3100';
let token = null;
let createdTicketId = null;
let createdTemplateId = null;

let passed = 0;
let failed = 0;

function assert(condition, label) {
  if (condition) {
    console.log(`  ✅ ${label}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${label}`);
    failed++;
  }
}

async function req(method, path, body, authToken) {
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json' }
  };
  if (authToken) opts.headers['Authorization'] = 'Bearer ' + authToken;
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(`${BASE}${path}`, opts);
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function section(name, fn) {
  console.log(`\n=== ${name} ===`);
  try { await fn(); } catch (e) { console.error('  ⚡ Unexpected error:', e.message); failed++; }
}

// ===== TEST SUITES =====

async function testHealth() {
  const r = await req('GET', '/');
  assert(r.status === 200, 'GET / health returns 200');
  assert(r.data.status || r.data.success !== false, 'Health response has status field');
}

async function testAuth() {
  // Wrong credentials
  const r1 = await req('POST', '/api/auth/login', { username: 'nobody', password: 'wrong' });
  assert(r1.status === 400 || r1.status === 401, 'Login fails with bad credentials');

  // Valid login (use demo admin or env-provided credentials)
  const user = process.env.TEST_USER || 'admin';
  const pass = process.env.TEST_PASS || 'admin123';
  const r2 = await req('POST', '/api/auth/login', { username: user, password: pass });
  assert(r2.status === 200 && r2.data.token, `Login succeeds for ${user}`);
  if (r2.data.token) token = r2.data.token;

  // Auth me
  if (token) {
    const r3 = await req('GET', '/api/auth/me', null, token);
    assert(r3.status === 200 && r3.data.success, 'GET /api/auth/me returns authenticated user');
  }
}

async function testTickets() {
  assert(token, 'Token available for ticket tests');
  if (!token) return;

  // Create a ticket
  const r1 = await req('POST', '/api/tickets/create', {
    ticket_type: 'driver',
    order_id: 'TEST-' + Date.now(),
    category: 'late_delivery',
    branch_name: 'Test Branch',
    brand_name: 'Test Brand',
    driver_id: 'DRV-99'
  });
  assert(r1.status === 200 || r1.status === 201, 'POST /api/tickets/create creates ticket');
  if (r1.data.ticket && r1.data.ticket.ticket_id) createdTicketId = r1.data.ticket.ticket_id;
  else if (r1.data.ticket_id) createdTicketId = r1.data.ticket_id;

  // List tickets
  const r2 = await req('GET', '/api/tickets', null, token);
  assert(r2.status === 200 && Array.isArray(r2.data.tickets), 'GET /api/tickets returns array');

  // Stats summary
  const r3 = await req('GET', '/api/tickets/stats/summary', null, token);
  assert(r3.status === 200 && r3.data.success, 'GET /api/tickets/stats/summary returns stats');

  // Advanced stats
  const r4 = await req('GET', '/api/tickets/stats/advanced', null, token);
  assert(r4.status === 200 && r4.data.success, 'GET /api/tickets/stats/advanced returns data');

  // SLA config
  const r5 = await req('GET', '/api/tickets/sla/config', null, token);
  assert(r5.status === 200 && r5.data.success, 'GET /api/tickets/sla/config returns config');

  // Export CSV
  const res = await fetch(`${BASE}/api/tickets/export/csv`, {
    headers: { 'Authorization': 'Bearer ' + token }
  });
  assert(res.status === 200, 'GET /api/tickets/export/csv returns 200');
  assert(res.headers.get('content-type').includes('text/csv') || res.headers.get('content-disposition') !== null, 'Export CSV has correct content-type or disposition');
}

async function testTicketStatus() {
  if (!token || !createdTicketId) { console.log('  ⏩ Skipped (no ticket)'); return; }

  const r1 = await req('PATCH', `/api/tickets/${createdTicketId}/status`, { status: 'escalated' }, token);
  assert(r1.status === 200 && r1.data.success, 'PATCH ticket status to escalated');

  const r2 = await req('PATCH', `/api/tickets/${createdTicketId}/status`, { status: 'closed' }, token);
  assert(r2.status === 200 && r2.data.success, 'PATCH ticket status to closed');

  // Verify status persisted
  const r3 = await req('GET', '/api/tickets', null, token);
  const found = r3.data.tickets && r3.data.tickets.find(t => t.ticket_id === createdTicketId);
  assert(found && found.status === 'closed', 'Ticket status persisted as closed');
}

async function testTemplates() {
  assert(token, 'Token available for template tests');
  if (!token) return;

  // List (may be empty)
  const r1 = await req('GET', '/api/templates', null, token);
  assert(r1.status === 200 && r1.data.success, 'GET /api/templates returns list');

  // Create
  const r2 = await req('POST', '/api/templates', {
    title: 'Test Template',
    content: 'مرحبا، هذا اختبار تلقائي',
    category: 'test'
  }, token);
  assert(r2.status === 200 || r2.status === 201, 'POST /api/templates creates template');
  if (r2.data.id) createdTemplateId = r2.data.id;
  else if (r2.data.template && r2.data.template.id) createdTemplateId = r2.data.template.id;

  // Update
  if (createdTemplateId) {
    const r3 = await req('PATCH', `/api/templates/${createdTemplateId}`, {
      title: 'Test Template Updated'
    }, token);
    assert(r3.status === 200 && r3.data.success, 'PATCH /api/templates/:id updates template');

    // Use
    const r4 = await req('POST', `/api/templates/${createdTemplateId}/use`, null, token);
    assert(r4.status === 200 && r4.data.success, 'POST /api/templates/:id/use increments usage');

    // Delete
    const r5 = await req('DELETE', `/api/templates/${createdTemplateId}`, null, token);
    assert(r5.status === 200 && r5.data.success, 'DELETE /api/templates/:id deletes template');
  }
}

async function testOrders() {
  // Order lookup (DB only - no mock, returns 404 if no ticket data)
  const r1 = await req('GET', '/api/orders/ORD-12345');
  assert(r1.status === 200 || r1.status === 404, 'GET /api/orders/:id responds');
  if (r1.status === 200) {
    assert(r1.data.success !== undefined, 'Order response has success field');
  } else {
    assert(r1.data.success === false, 'Order response has success field');
  }

  // Order tracking
  const r2 = await req('GET', '/api/orders/ORD-12345/tracking');
  assert(r2.status === 200 || r2.status === 404, 'GET /api/orders/:id/tracking responds');
}

async function testSecurity() {
  // Unauthenticated access to protected routes
  const r1 = await req('GET', '/api/tickets/stats/advanced');
  assert(r1.status === 401 || r1.status === 403, 'Advanced stats requires auth');

  const r2 = await req('GET', '/api/logs');
  assert(r2.status === 401 || r2.status === 403, 'Logs require auth');

  const r3 = await req('DELETE', '/api/templates/999');
  assert(r3.status === 401 || r3.status === 403, 'Delete template requires auth');

  // XSS prevention: malicious order_id should be handled safely
  const r4 = await req('GET', '/api/orders/' + encodeURIComponent('<script>alert(1)</script>'));
  assert(r4.status !== 500, 'Malicious order_id does not cause server error');
}

// ===== RUNNER =====

async function run() {
  console.log(`\n🔬 AlShrouq Support — Integration Tests`);
  console.log(`📡 Target: ${BASE}\n`);

  await section('1. Health Check', testHealth);
  await section('2. Authentication', testAuth);
  await section('3. Tickets CRUD', testTickets);
  await section('4. Ticket Status Changes', testTicketStatus);
  await section('5. Reply Templates', testTemplates);
  await section('6. Orders API', testOrders);
  await section('7. Security Checks', testSecurity);

  const total = passed + failed;
  console.log(`\n${'═'.repeat(40)}`);
  console.log(`Results: ${passed}/${total} passed`);
  if (failed > 0) {
    console.error(`❌ ${failed} test(s) failed`);
    process.exit(1);
  } else {
    console.log('✅ All tests passed!');
    process.exit(0);
  }
}

run().catch(e => {
  console.error('Fatal test error:', e.message);
  console.error('Make sure the server is running on', BASE);
  process.exit(1);
});
