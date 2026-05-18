# QuizKrida — For COCSIT College

A full-featured online examination platform frontend built with **Vite + React**.

---

## Tech Stack

| Tool | Purpose |
|------|---------|
| Vite + React 18 | Build tooling & UI |
| React Router v6 | Client-side routing |
| TanStack React Query v5 | Server state & caching |
| React Hook Form | Forms & validation |
| Axios | HTTP client with JWT interceptors |
| React Hot Toast | Notifications |

---

## Getting Started

### Prerequisites
- Node.js 18+
- Backend running at `http://localhost:8080`
- (Optional) AI service at `http://localhost:8081`

### Install & Run

```bash
npm install
npm run dev
```

App runs at: **http://localhost:5173**

### Build for Production

```bash
npm run build
npm run preview
```

---

## Environment Variables

Create a `.env` file in the project root:

```env
VITE_API_BASE=http://localhost:8080
VITE_AI_BASE=http://localhost:8081
```

---

## Routes

| Path | Access | Description |
|------|--------|-------------|
| `/` | Public | Landing page with Attend Test CTA |
| `/login` | Public | Staff/Admin login |
| `/play` | Public | Student test player |
| `/dashboard` | Staff/Admin | Quiz management |
| `/dashboard/create` | Staff/Admin | Create test wizard |
| `/dashboard/preview/:quizId` | Staff/Admin | Preview quiz |
| `/manage/staff` | Admin only | Staff management |
| `/manage/members` | Admin only | Premium members |

---

## Key Flows

### Student Attend Test
1. Click **Attend Test** on landing page
2. Enter Quiz ID + Email → backend validates
3. Premium: enter member password → login
4. Regular: enter name, roll, class, division
5. Read instructions → click **Enter Fullscreen & Start Test**
6. Answer section-by-section with countdown timer
7. Submit or auto-submit on timer/tab switch

### Anti-Cheat
- Fullscreen required to start
- Tab switch / minimize triggers a confirmation dialog
- 3 confirmed leaves → auto-submit
- Leave events sent to backend (`POST /api/v2/public/play/leave-event`)
- Text selection disabled on exam screen

### Staff Create Test
1. Fill quiz info → creates quiz on backend, receives `quizId`
2. Add sections with name + timer
3. Per section: add questions manually, AI-generate, or import from question bank
4. Save → `POST /api/v2/questions`

---

## CSS Architecture

Single stylesheet: `src/styles/global.css`
- CSS variables for all colors, radii, shadows
- Font: **DM Serif Display** (headings) + **Plus Jakarta Sans** (body)
- Mobile-first, responsive

---

## Test Credentials (update as needed)

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@cocsit.edu | (set on backend) |
| Staff | staff@cocsit.edu | (set on backend) |

---

## API Reference

See `api-docs.json` (OpenAPI 3.1) for full spec.

Base URL: `http://localhost:8080`

Key endpoints:
- `POST /api/v2/public/play` — validate quiz + email
- `POST /api/v2/public/play/attendance` — mark attendance
- `GET /api/v2/public/play/{quizId}/{section}` — fetch questions
- `POST /api/v2/public/play/submit` — submit answers
- `POST /api/v2/public/auth/login` — staff login
- `GET /api/v2/dashboard?email=` — staff dashboard
- `POST /api/v2/create` — create quiz
- `POST /api/v2/questions` — save questions

---

## Sample cURL

```bash
# Student: load quiz
curl -X POST http://localhost:8080/api/v2/public/play \
  -H "Content-Type: application/json" \
  -d '{"quizId": 637283, "email": "student@college.edu", "name": null, "premium": null}'

# Staff: login
curl -X POST http://localhost:8080/api/v2/public/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "staff@cocsit.edu", "password": "yourpassword"}'

# Admin: send results
curl -X GET http://localhost:8080/api/v2/admin/result/email/637283 \
  -H "Authorization: Bearer <token>"
```
