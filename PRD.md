# AlShrouq Express — Smart AI Support Ticketing System
## Product Requirements Document (PRD)

---

## 1. Project Overview / نظرة عامة على المشروع

| Item | Details |
|------|---------|
| **Project Name** | AlShrouq Smart Support System |
| **Company** | AlShrouq Express — Last Mile Delivery (Saudi Arabia) |
| **Project Owner** | Abdelsadek El Shazly — Operations & Project Management |
| **Tech Stack** | Node.js + Express + Socket.io + Google Gemini AI |
| **Database** | JSON file-based (upgradable to PostgreSQL/MongoDB) |
| **Languages Supported** | Arabic + English (bilingual) |
| **Current Phase** | Backend MVP — Phase 2 Complete |

---

## 2. Business Problem / المشكلة

- كل التواصل مع المناديب والمطاعم بيتم عن طريق **جروبات الواتساب** — مفيش tracking أو KPIs.
- All communication with drivers and restaurants happens through **WhatsApp groups** — no tracking or KPIs.
- مفيش نظام تيكتس رسمي — المشاكل بتضيع وبتتأخر.
- No formal ticketing system — issues get lost and delayed.
- مفيش AI — كل مشكلة محتاجة تدخل بشري حتى لو الحل بسيط.
- No AI — every issue requires human intervention even if the solution is simple.

---

## 3. Solution / الحل

نظام تيكتينج ذكي بـ 3 نقاط دخول:

| Entry Point | User | Method |
|-------------|------|--------|
| **Driver App** | المندوب | زر دعم داخل التطبيق |
| **Dashboard** | المطعم (عنده داش بورد) | أداة دعم داخل الداش بورد |
| **Web Chat** | المطعم (مفيش داش بورد) | موقع شات من الموبايل/اللابتوب |

### Flow:
```
User opens ticket → AI responds with predefined scenarios →
  → Resolved? → Close ticket ✅
  → Not resolved after 2 attempts? → Escalate to human agent 🧑‍💻
```

---

## 4. System Architecture / هيكل النظام

```
alshrouq-support/
├── .env                          # API keys (GEMINI_API_KEY, PORT)
├── .gitignore                    # Protects sensitive files
├── package.json                  # Project config & scripts
├── data/                         # Persistent JSON storage
│   ├── tickets.json              # All tickets
│   └── conversations.json        # Chat histories
└── src/
    ├── index.js                  # Main server (Express + Socket.io)
    ├── db/
    │   └── database.js           # Data persistence layer (JSON files)
    ├── routes/
    │   ├── tickets.js            # Ticket CRUD API
    │   └── ai.js                 # AI chat API + categories
    ├── services/
    │   └── gemini.js             # Google Gemini AI integration + scenarios
    ├── scenarios/
    │   ├── driver.js             # Driver ticket categories & scripts
    │   └── restaurant.js         # Restaurant ticket categories & scripts
    └── socket/
        └── chat.js               # Real-time Socket.io chat handler
```

---

## 5. What's Built (Completed) / اللي اتعمل ✅

### Phase 1 — Environment Setup ✅
- [x] Node.js v24 + npm installed
- [x] Project initialized
- [x] All packages installed
- [x] Gemini API key configured

### Phase 2 — Backend API ✅
- [x] Express server with Socket.io
- [x] Ticket CRUD API (create, read, update status, filter)
- [x] AI Chat API (send message, get AI response, conversation history)
- [x] Google Gemini AI integration

### Phase 2.5 — Improvements (Just Added) ✅
- [x] **Persistent storage** — tickets & conversations saved to JSON files (survive restarts)
- [x] **Predefined AI scenarios** — 7 driver categories, 6 restaurant categories with scripts
- [x] **Scenario-based AI responses** — AI follows predefined scripts instead of open-ended
- [x] **Auto-escalation detection** — AI detects when to escalate to human
- [x] **Socket.io real-time chat** — live chat support with rooms per ticket
- [x] **Category endpoint** — API to get available categories for driver/restaurant
- [x] **Ticket filtering** — filter by status, type, driver_id, order_id
- [x] **KPI stats endpoint** — total tickets, open, escalated, closed, AI resolution rate
- [x] **Bilingual support** — Arabic + English in AI responses
- [x] **Security: .gitignore** — protects API keys from being committed
- [x] **Removed unused packages** — cleaned up @anthropic-ai/sdk
- [x] **Lower AI temperature** — 0.3 for consistent, reliable responses
- [x] **Proper start scripts** — `npm start` and `npm run dev`

---

## 6. API Reference / مرجع الـ APIs

### Base URL: `http://localhost:3000`

### Tickets

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/tickets/create` | Create new ticket |
| `GET` | `/api/tickets` | Get all tickets (filterable) |
| `GET` | `/api/tickets/:ticket_id` | Get single ticket |
| `PATCH` | `/api/tickets/:ticket_id/status` | Update ticket status |
| `GET` | `/api/tickets/stats/summary` | Get KPI statistics |

#### Create Ticket — Request Body:
```json
{
  "order_id": "ORD-12345",
  "driver_id": "DRV-001",
  "branch_name": "Riyadh Central",
  "brand_name": "Al Baik",
  "ticket_type": "driver",
  "category": "order_issue"
}
```

#### Filter Tickets — Query Params:
```
GET /api/tickets?status=open&ticket_type=driver&driver_id=DRV-001
```

### AI Chat

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/ai/categories/:ticket_type` | Get categories (driver/restaurant) |
| `POST` | `/api/ai/chat` | Send message to AI |
| `GET` | `/api/ai/chat/:ticket_id` | Get conversation history |

#### AI Chat — Request Body:
```json
{
  "ticket_id": "uuid-here",
  "message": "I can't find the customer address",
  "ticket_context": {
    "order_id": "ORD-12345",
    "driver_id": "DRV-001",
    "branch_name": "Riyadh Central",
    "brand_name": "Al Baik",
    "ticket_type": "driver",
    "category": "order_issue"
  }
}
```

### Socket.io Events

| Event | Direction | Description |
|-------|-----------|-------------|
| `join_ticket` | Client → Server | Join a ticket chat room |
| `send_message` | Client → Server | Send message (triggers AI response) |
| `request_escalation` | Client → Server | Manually escalate ticket |
| `close_ticket` | Client → Server | Close a ticket |
| `conversation_history` | Server → Client | Previous messages on join |
| `new_message` | Server → Client | New message (user or AI) |
| `ticket_escalated` | Server → Client | Ticket was escalated |
| `ticket_closed` | Server → Client | Ticket was closed |
| `error_msg` | Server → Client | Error occurred |

---

## 7. AI Ticket Categories / تصنيفات التيكتس

### Driver Categories (7):
| ID | English | Arabic | Auto-Escalate? |
|----|---------|--------|-----------------|
| `order_issue` | Order Issue | مشكلة في الطلب | No (conditional) |
| `payment` | Payment Issue | مشكلة في الدفع | **Yes — Always** |
| `app_issue` | App / Technical Issue | مشكلة تقنية في التطبيق | No (conditional) |
| `accident` | Accident / Emergency | حادث / طوارئ | **Yes — Always** |
| `restaurant_issue` | Restaurant Issue | مشكلة مع المطعم | No (conditional) |
| `customer_issue` | Customer Issue | مشكلة مع العميل | No (conditional) |
| `other` | Other | أخرى | **Yes — Always** |

### Restaurant Categories (6):
| ID | English | Arabic | Auto-Escalate? |
|----|---------|--------|-----------------|
| `order_issue` | Order Issue | مشكلة في الطلب | No (conditional) |
| `driver_issue` | Driver Issue | مشكلة مع المندوب | No (conditional) |
| `payment` | Payment / Invoice | الدفع / الفواتير | **Yes — Always** |
| `system_issue` | System / Dashboard Issue | مشكلة في النظام | No (conditional) |
| `menu_update` | Menu Update | تحديث القائمة | No (conditional) |
| `other` | Other | أخرى | **Yes — Always** |

---

## 8. KPIs & Success Metrics / مؤشرات الأداء

| KPI | Target | Measured By |
|-----|--------|-------------|
| AI Resolution Rate | > 60% of tickets | `GET /api/tickets/stats/summary` |
| Avg. Resolution Time | < 5 minutes for AI-resolved | Ticket timestamps |
| Escalation Rate | < 40% | Escalated vs Total |
| Ticket Volume | Track growth | Daily/weekly counts |
| Response Time | < 3 seconds for AI | API response timing |

---

## 9. What's Missing / الناقص — Next Phases

### Phase 3 — Frontend Web Chat (HIGH PRIORITY) 🔴
- [ ] HTML/CSS/JS chat widget
- [ ] Responsive design (mobile + desktop)
- [ ] Arabic RTL support
- [ ] Category selection UI
- [ ] Real-time messages via Socket.io
- [ ] "Talk to Agent" button
- [ ] Ticket status display

### Phase 4 — Support Agent Dashboard 🟡
- [ ] Agent login page
- [ ] Live ticket queue (open, escalated)
- [ ] Agent can join escalated conversations
- [ ] Agent can close tickets
- [ ] Ticket history & search
- [ ] KPI dashboard with charts

### Phase 5 — Database Upgrade 🟡
- [ ] Migrate from JSON files to PostgreSQL or MongoDB
- [ ] Add user authentication (agents)
- [ ] Add ticket assignment (which agent handles which ticket)
- [ ] Add ticket priority levels (low, medium, high, urgent)

### Phase 6 — Integration with AlShrouq System 🟡
- [ ] API to pull order details from AlShrouq dashboard
- [ ] Embed chat widget in Driver App (WebView)
- [ ] Embed chat widget in Restaurant Dashboard
- [ ] Push notifications for escalated tickets

### Phase 7 — Advanced AI Features 🟢
- [ ] AI learns from resolved tickets (knowledge base)
- [ ] Multi-turn scenario flows (decision trees)
- [ ] Sentiment analysis for priority escalation
- [ ] Auto-categorization from message content
- [ ] AI-generated ticket summaries for agents

### Phase 8 — Production & Deployment 🟢
- [ ] Deploy to cloud (Railway / Render / VPS)
- [ ] Set up HTTPS with proper domain
- [ ] Restrict CORS to allowed domains only
- [ ] Add rate limiting
- [ ] Add logging & monitoring
- [ ] Backup strategy for data
- [ ] Load testing

---

## 10. Ticket Data Model / شكل التيكت

```json
{
  "ticket_id": "uuid-v4",
  "order_id": "ORD-12345",
  "driver_id": "DRV-001",
  "restaurant_id": "REST-001",
  "branch_name": "Riyadh Central",
  "brand_name": "Al Baik",
  "ticket_type": "driver | restaurant",
  "category": "order_issue | payment | ...",
  "status": "open | ai_active | escalated | closed",
  "was_escalated": false,
  "created_at": "2026-03-23T12:00:00.000Z",
  "updated_at": "2026-03-23T12:05:00.000Z",
  "resolved_at": null
}
```

### Ticket Statuses:
| Status | Meaning |
|--------|---------|
| `open` | Ticket just created |
| `ai_active` | AI is handling the conversation |
| `escalated` | Transferred to human agent |
| `closed` | Issue resolved & ticket closed |

---

## 11. How to Run / طريقة التشغيل

```bash
# Install dependencies
npm install

# Start server
npm start

# Start in dev mode (auto-restart on changes)
npm run dev

# Server runs on http://localhost:3000
```

### Environment Variables (.env):
```
PORT=3000
GEMINI_API_KEY=your_gemini_api_key_here
```

---

## 12. Technology Decisions / قرارات تقنية

| Decision | Choice | Reason |
|----------|--------|--------|
| Runtime | Node.js | Fast, JS everywhere, great ecosystem |
| Framework | Express v5 | Mature, simple, widely used |
| AI Provider | Google Gemini Flash | Free tier, fast, good Arabic support |
| Real-time | Socket.io | Industry standard for live chat |
| Storage (now) | JSON files | Simple, no setup, good for MVP |
| Storage (later) | PostgreSQL | Scalable, relational, reliable |
| IDs | UUID v4 | Globally unique, no collision |

---

*Last Updated: March 23, 2026*
*Version: 1.0.0*
