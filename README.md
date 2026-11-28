# GoalForge

**Turn ambitions into actions.** GoalForge is an AI-assisted, adaptive goal planner. Describe a goal and your constraints, get a realistic roadmap of milestones and daily tasks scheduled within the time you actually have, work from a focused daily view, and re-plan honestly when you fall behind.

![Landing page](docs/screenshots/landing.jpg)

> AI drafts the plan. Deterministic, tested code decides the schedule, the goal health, today's recommendation and every metric. AI output is always validated, never trusted blindly, and is clearly labelled when it comes from mock mode.

---

## Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Architecture](#architecture)
- [How the planning engine works](#how-the-planning-engine-works)
- [Database design](#database-design)
- [REST API](#rest-api)
- [Local setup](#local-setup)
- [Environment variables](#environment-variables)
- [AI configuration and mock mode](#ai-configuration-and-mock-mode)
- [Testing](#testing)
- [Deployment (Vercel + Render + MongoDB Atlas)](#deployment-vercel--render--mongodb-atlas)
- [Security notes](#security-notes)
- [Known limitations](#known-limitations)

---

## Features

| Area                                   | What it does                                                                                                                                                                                                                                                                                                                                                                                                    |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **AI goal creation**                   | Enter a title, description, category, deadline, daily minutes, experience level and constraints, or start from one of six templates. Gemini (or mock mode) drafts a summary, a strategy, 3–6 milestones and tasks with completion criteria, estimates and priorities. You can **review, edit (titles, estimates, priorities, add or remove tasks and milestones) or regenerate with feedback** before saving.   |
| **Server-side scheduling**             | The AI never sets dates. The scheduler packs tasks into days in roadmap order without exceeding your daily budget, and the preview shows live dates and whether the plan fits your deadline.                                                                                                                                                                                                                    |
| **Interactive roadmap**                | A vertical CSS timeline of milestones with progress rings, derived statuses (Not started, In progress, Completed), target dates, expand and collapse, inline rename, and full task create, edit, delete, start and complete.                                                                                                                                                                                    |
| **Adaptive replanning** (core feature) | **Review & adapt plan** detects overdue and over-capacity work. It lets you change daily time or the deadline and explain what happened. It then redistributes only unfinished work, shows previous vs proposed dates, recommends a deadline extension or more daily time when the work can't fit, and applies changes only after you approve. Completed work is never touched, and every adaptation is logged. |
| **Optional AI simplification**         | Inside the adapt flow you can ask for split, simplify or deprioritize suggestions. You tick the ones you want and the deterministic schedule updates immediately.                                                                                                                                                                                                                                               |
| **Today**                              | A recommended next action with visible reasons, today's tasks, overdue work, completed today and a workload meter against your daily capacity. Tasks in later milestones are marked **Blocked** while earlier milestone work is unfinished. No AI request is needed.                                                                                                                                            |
| **Break it down**                      | AI splits a daunting task into 2–5 steps. You choose and edit the steps, which are saved as a checklist inside the task. They are not counted as separate roadmap tasks, and you still complete the parent task yourself.                                                                                                                                                                                       |
| **Goal health**                        | On Track, At Risk, Behind Schedule or Completed, based on transparent rules. The reason is always shown.                                                                                                                                                                                                                                                                                                        |
| **Dashboard**                          | Greeting, four metrics from stored data, active goals, today's focus, weekly activity, upcoming milestones, and an insight banner that appears only when a goal needs attention.                                                                                                                                                                                                                                |
| **Analytics**                          | Last 7 days, weekly completions (8 weeks), completed vs pending, goal-wise progress, current and longest streak, and a GitHub-style 12-week heatmap built with CSS Grid.                                                                                                                                                                                                                                        |
| **Quality of life**                    | Dark-first design with a persisted light theme, collapsible sidebar, breadcrumbs, responsive layout down to phone widths, skeleton loaders, empty states, toasts with undo on completion, confirmation dialogs and keyboard-accessible Radix primitives.                                                                                                                                                        |

## Screenshots

|                                                                                                                           |                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| ![Dashboard](docs/screenshots/dashboard.jpg) **Dashboard**: metrics, insight banner, active goals                         | ![Today](docs/screenshots/today.jpg) **Today**: recommendation with reasons, blocked tasks, overdue |
| ![Roadmap preview](docs/screenshots/roadmap-preview.jpg) **Roadmap preview**: editable, labelled mock output              | ![Goal roadmap](docs/screenshots/goal-roadmap.jpg) **Goal roadmap**: timeline, health, strategy     |
| ![Adapt preview](docs/screenshots/adapt-preview.jpg) **Adapt preview**: infeasible deadline, recommendations, suggestions | ![Analytics](docs/screenshots/analytics.jpg) **Analytics** from real completions                    |
| ![Light theme](docs/screenshots/dashboard-light.jpg) **Light theme**                                                      |                                                                                                     |

All screenshots come from the running app using the seed data (`npm run seed`) in mock AI mode.

## Architecture

```mermaid
flowchart LR
  subgraph Browser["React SPA (Vite)"]
    Pages["Pages<br/>Dashboard · Today · Goals · Analytics · Settings"]
    Ctx["Context<br/>Auth · Theme · Layout"]
    Api["services/api.js<br/>Axios, withCredentials,<br/>X-Requested-With header"]
    Pages --> Api
    Ctx --> Api
  end

  subgraph Server["Express API (modular monolith)"]
    MW["Middleware<br/>helmet · CORS allow-list · CSRF guard ·<br/>rate limits · JWT cookie auth · Zod validation"]
    Ctrl["Thin controllers"]
    subgraph Services
      Sched["scheduler.service<br/>(pure, deterministic)"]
      Prog["progress / health / focus<br/>(pure)"]
      AI["ai.service<br/>Gemini or mock + Zod validation"]
      Road["roadmap · goal · task ·<br/>adaptation · analytics"]
    end
    MW --> Ctrl --> Road
    Road --> Sched
    Road --> Prog
    Road --> AI
  end

  Api -- "/api (cookie session)" --> MW
  Road --> DB[(MongoDB<br/>users · goals · tasks)]
  AI -. "server-side only" .-> Gemini[[Google Gemini API]]
```

```
goalforge/
├── client/                  React 19 + Vite + Tailwind v4 + Radix (shadcn-style) + Recharts
│   └── src/
│       ├── components/{ui,layout,goals,roadmap,tasks,dashboard,analytics}
│       ├── pages/           one file per route
│       ├── context/         AuthContext, ThemeContext, LayoutContext
│       ├── hooks/           useApi, useAiStatus, useDocumentTitle
│       ├── services/api.js  the only place that talks to the server
│       └── utils/           formatting, constants/templates, client copy of the packing rule
├── server/                  Node + Express 5 + Mongoose 9 + Zod 4
│   ├── src/
│   │   ├── config/          env (validated with Zod), db
│   │   ├── models/          User, Goal (embedded milestones + adaptation history), Task
│   │   ├── routes/          single REST router
│   │   ├── controllers/     thin request/response mapping
│   │   ├── services/        all business logic (see below)
│   │   ├── middleware/      auth, CSRF, validation, rate limits, errors
│   │   ├── validators/      Zod schemas for requests AND AI responses
│   │   └── scripts/seed.js  optional demo data
│   └── tests/               Vitest + Supertest + mongodb-memory-server
├── docs/screenshots/
└── package.json             npm workspaces; `npm run dev` starts both apps
```

**Key decisions**

- **Modular monolith, layered.** Controllers only map HTTP to service calls. Every rule (progress, health, scheduling, recommendations, streaks) is a pure function in `server/src/services`, so it is unit-tested without a database.
- **No stored derived numbers.** Progress, milestone status, health and analytics are computed from tasks on every read, so they can't drift. Goal `status` is stored only because "archived" is a user choice. It is re-synced from tasks after each task change (all done → completed, reopened → active).
- **Calendar dates as `YYYY-MM-DD` strings** in the user's timezone (stored on the user). `completedAt` is a real timestamp that is converted to the user's local date for streaks and "completed today". This avoids off-by-one timezone bugs.
- **AI is an untrusted input.** It suggests structure. The server validates it, clamps it and schedules it.

## How the planning engine works

### Scheduler (`scheduler.service.js`)

Tasks are worked in **milestone order, then task order** (milestones are prerequisites). They are packed into days from the start date:

- A task starts on a day only if it fits in what is left of that day's budget, or if the day is still empty.
- A task longer than a full day starts on a fresh day and carries over into the next day(s). **No day is ever loaded beyond its budget.**
- Minutes already completed today count against today.

`validateSchedule()` re-checks those invariants independently before anything is saved. `minimumDailyMinutesToFit()` finds the smallest daily budget (in 15-minute steps) that meets the deadline.

### Adaptive replanning (`adaptation.service.js`)

1. **Preview** (`POST /goals/:id/adaptation/preview`) loads all tasks. Completed tasks are set aside untouched. Unfinished tasks (including overdue ones) are re-sequenced, with any suggestions you accepted applied in memory, and packed from today using your new daily time and deadline. The response includes previous vs proposed dates, the rescheduled count, an explanation, a feasibility check, a **recommended deadline** and **recommended daily minutes** when the work doesn't fit, low-priority tasks you could drop, and a **fingerprint** of the plan.
2. **Optional AI suggestions** (split, simplify or deprioritize) only reference unfinished task IDs. They are filtered server-side and are never applied unless you tick them.
3. **Apply** (`POST /goals/:id/adaptation/apply`) recomputes the plan from current data. It **rejects with `409 PLAN_CHANGED` if the fingerprint differs** (for example, a task was completed in another tab) and re-validates the schedule. It then writes the changes with a status guard that excludes completed tasks, inside a transaction when the database supports one. Finally it appends `{ at, reason, summary, rescheduledCount, previous/new deadline and daily minutes }` to the goal's adaptation history.

### Goal health (`health.service.js`)

The first rule that matches wins:

| Status          | Rule                                                                                                                          |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Completed       | Goal marked completed, or every roadmap task done                                                                             |
| Behind Schedule | Deadline passed with work left, **or** remaining effort > days left × daily minutes, **or** overdue work ≥ 2 days of capacity |
| At Risk         | Any overdue task, **or** remaining effort uses > 85% of the available time                                                    |
| On Track        | Otherwise                                                                                                                     |

Remaining effort is reduced proportionally by ticked checklist steps.

### Today's recommendation (`focus.service.js`)

`score = overdue (40 + 3/day, max +21) + scheduled today (25) + in progress (15) + priority (high 20 / medium 10) + due within 2 days (8) + goal at risk/behind (5/10)`

Tasks in a milestone after the goal's current (earliest unfinished) milestone are **blocked** and never recommended. The focus list is built greedily within each goal's remaining daily capacity. The reasons behind each score are shown in the UI.

### Streaks (`analytics.service.js`)

A streak day is a calendar day, in your timezone, on which at least one roadmap task was completed. The current streak counts back from today, or from yesterday if nothing is done yet today. Reopening a task removes its completion, so streaks always reflect real data.

## Database design

There are three collections. Milestones are **embedded** in goals because they belong to exactly one roadmap. Tasks are a **separate collection** for efficient daily and cross-goal queries.

```
User   { _id, name, email (unique, lowercase), passwordHash (select:false), timezone,
         preferences: { theme: 'dark'|'light', defaultDailyMinutes }, createdAt, updatedAt }

Goal   { _id, userId, title, description, category, experienceLevel,
         startDate, targetDate (YYYY-MM-DD), dailyAvailableMinutes, constraints,
         summary, strategy, status: 'active'|'completed'|'archived', completedAt,
         aiSource: 'gemini'|'mock'|'manual',
         milestones: [{ _id, title, description, order, targetDate }],
         adaptationHistory: [{ _id, at, reason, summary, rescheduledCount,
                               previousTargetDate, newTargetDate,
                               previousDailyMinutes, newDailyMinutes, appliedSuggestions }],
         createdAt, updatedAt }

Task   { _id, userId, goalId, milestoneId, title, description, completionCriteria,
         status: 'pending'|'in_progress'|'completed', priority: 'low'|'medium'|'high',
         order, estimatedMinutes, scheduledDate (YYYY-MM-DD),
         checklist: [{ _id, title, estimatedMinutes, done }], completedAt, createdAt, updatedAt }
```

Indexes: `users.email` (unique), `goals {userId, status, createdAt}`, `tasks {goalId, milestoneId, order}`, `tasks {userId, scheduledDate, status}`, `tasks {userId, completedAt}`.

## REST API

All responses are JSON. Errors use the shape `{ "error": { "code", "message", "details?" } }`. Protected routes require the `gf_token` HTTP-only cookie. State-changing requests must send `X-Requested-With: GoalForge`. Another user's resources return **404**, so their existence isn't leaked.

| Method | Endpoint                               | Description                                                                                                                                          |
| ------ | -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/api/health`                          | Liveness and DB status                                                                                                                               |
| POST   | `/api/auth/register`                   | `{ name, email, password, timezone? }` → sets cookie                                                                                                 |
| POST   | `/api/auth/login`                      | `{ email, password }` → sets cookie                                                                                                                  |
| POST   | `/api/auth/logout`                     | Clears the cookie                                                                                                                                    |
| GET    | `/api/auth/me`                         | Current user                                                                                                                                         |
| PATCH  | `/api/users/me`                        | `{ name?, timezone?, preferences?, currentPassword?, newPassword? }`                                                                                 |
| GET    | `/api/goals?status=`                   | Goals with computed progress, health, milestones                                                                                                     |
| POST   | `/api/goals`                           | Save a reviewed roadmap (`goal fields + summary, strategy, aiSource, milestones[{ title, description, tasks[] }]`); dates are recomputed server-side |
| GET    | `/api/goals/:id`                       | Goal detail: tasks, milestone progress, health, adaptation history                                                                                   |
| PATCH  | `/api/goals/:id`                       | `{ title?, description?, category?, constraints?, status?, milestones?[{ id, title?, description? }] }`                                              |
| DELETE | `/api/goals/:id`                       | Deletes the goal and its tasks                                                                                                                       |
| POST   | `/api/goals/:id/tasks`                 | Create a task in a milestone                                                                                                                         |
| GET    | `/api/tasks?goalId=&status=&from=&to=` | Filtered task list                                                                                                                                   |
| GET    | `/api/tasks/today`                     | Recommendation, focus list, today, overdue, completed today, capacity                                                                                |
| PATCH  | `/api/tasks/:id`                       | Edit fields, status (sets/clears `completedAt`) or checklist                                                                                         |
| DELETE | `/api/tasks/:id`                       | Delete a task                                                                                                                                        |
| POST   | `/api/tasks/:id/breakdown`             | AI preview of 2–5 steps (not saved; accept via PATCH checklist)                                                                                      |
| POST   | `/api/ai/generate-roadmap`             | AI roadmap **preview** with scheduled dates and feasibility (not saved)                                                                              |
| GET    | `/api/ai/status`                       | `{ mode: 'mock'                                                                                                                                      | 'gemini', model }` |
| POST   | `/api/goals/:id/adaptation/preview`    | `{ reason?, dailyMinutes?, targetDate?, suggestions?, includeAiSuggestions? }`                                                                       |
| POST   | `/api/goals/:id/adaptation/apply`      | `{ fingerprint, reason?, dailyMinutes?, targetDate?, suggestions? }` → `409 PLAN_CHANGED` if stale                                                   |
| GET    | `/api/analytics/overview`              | Totals, streaks, last 7 days, 8 weekly buckets, goal-wise progress                                                                                   |
| GET    | `/api/analytics/activity`              | Streaks and 12-week heatmap                                                                                                                          |

## Local setup

> New to the project? [GETTING_STARTED.md](GETTING_STARTED.md) is a step-by-step guide covering the database, `.env`, troubleshooting and mock vs live AI.

**Prerequisites:** Node.js ≥ 20.19 (developed on Node 26) and MongoDB running locally (or a MongoDB Atlas URI).

```bash
git clone <your-fork> goalforge && cd goalforge
npm install
cp server/.env.example server/.env    # then set JWT_SECRET (see below)
npm run seed                          # optional demo data
npm run dev                           # API on :5050, web app on :5173
```

Open http://localhost:5173. With seed data, log in as **demo@goalforge.test / demo-password-123** (a local demo account created by `npm run seed`).

Useful root scripts:

| Command                           | What it does                                                 |
| --------------------------------- | ------------------------------------------------------------ |
| `npm run dev`                     | API (nodemon) and web (Vite) together                        |
| `npm test`                        | Server (Vitest + Supertest) and client unit tests            |
| `npm run lint`                    | ESLint for both workspaces                                   |
| `npm run build`                   | Production build of the client into `client/dist`            |
| `npm run format` / `format:check` | Prettier                                                     |
| `npm run seed`                    | Reset and seed the demo account only (refuses in production) |

## Environment variables

`server/.env` (see `server/.env.example`):

| Variable                     | Default                               | Notes                                                                                                         |
| ---------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`                   | `development`                         | `production` enables secure cross-site cookies and proxy trust                                                |
| `PORT`                       | `5050`                                | Render injects this automatically                                                                             |
| `MONGODB_URI`                | `mongodb://127.0.0.1:27017/goalforge` | Local or Atlas                                                                                                |
| `JWT_SECRET`                 | —                                     | **Required**, ≥16 chars. Generate: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `JWT_EXPIRES_IN`             | `7d`                                  | Session length                                                                                                |
| `CLIENT_ORIGIN`              | `http://localhost:5173`               | Comma-separated allow-list used by CORS and the CSRF origin check                                             |
| `AI_MODE`                    | `auto`                                | `auto` · `mock` · `gemini`                                                                                    |
| `GEMINI_API_KEY`             | empty                                 | Server-only                                                                                                   |
| `GEMINI_MODEL`               | `gemini-3.8-flash`                    | Any Gemini model that supports JSON output                                                                    |
| `AI_TIMEOUT_MS`              | `45000`                               | Per-request timeout                                                                                           |
| `AI_RATE_LIMIT_PER_10_MIN`   | `20`                                  | Per user, AI endpoints only                                                                                   |
| `AUTH_RATE_LIMIT_PER_15_MIN` | `30`                                  | Per IP, login and register                                                                                    |

`client/.env` (optional): `VITE_API_URL`. Leave it empty to call `/api`, which goes through the Vite proxy in development and the Vercel rewrite in production.

## AI configuration and mock mode

- **Live AI:** set `GEMINI_API_KEY` (from Google AI Studio) and leave `AI_MODE=auto`. Requests use the official `@google/genai` SDK with `responseMimeType: application/json` and a JSON schema, run only on the server, and are rate-limited per user.
- **Validation:** every response is parsed and validated with Zod. One automatic retry follows invalid JSON or a schema mismatch, after which the user sees a clear error. Roadmaps are sanitised: at most 6 milestones, 8 tasks per milestone and 40 tasks total, estimates clamped to 10–240 minutes, and empty milestones dropped, with a warning shown when anything was trimmed. Timeouts, 429 rate limits, bad keys and provider failures map to friendly errors (`AI_TIMEOUT`, `AI_RATE_LIMITED`, `AI_AUTH_FAILED`, `AI_FAILED`).
- **Mock mode** is used when no key is set (or with `AI_MODE=mock`). It returns deterministic, category-specific sample output that goes through the same validation and scheduling. It is **always labelled**: a "Mock AI mode" chip in the top bar, "Mock AI · sample output" badges on every generated roadmap, breakdown and suggestion list, and `aiSource: "mock"` stored on goals. It is never presented as live AI.

## Testing

```bash
npm test
```

- **Server (57 tests).** Unit tests cover the scheduler (daily capacity, multi-day tasks, minutes already done today, infeasible deadlines, recommended extensions, preservation of completed tasks, suggestion application, fingerprints), progress (empty goals, checklist exclusion, reopening), overdue detection, every health rule, streaks (including timezone boundaries), the focus algorithm (blocked milestones, capacity), and AI handling (invalid JSON retry, schema rejection, timeout and rate-limit mapping, clamping, unknown-ID filtering) using an injected fake client. API tests with Supertest cover register, login, logout and me, the CSRF header, duplicate emails, 401 on protected routes, **404 on every cross-user goal and task operation**, the full roadmap → goal → complete/reopen → breakdown → today flow, goal completion syncing, adaptation preview/apply (completed task unchanged), the `409` stale-preview check, infeasible deadlines with applied split suggestions, and analytics derived from completions.
- **Client (4 tests):** date and format helpers, and parity of the client packing rule with the server's.
- API tests use **mongodb-memory-server**, which downloads a MongoDB binary on first run. To reuse a local install, use `MONGOMS_SYSTEM_BINARY=$(which mongod) npm test`, or point `TEST_MONGODB_URI` at a disposable database.

What was verified manually in the browser (mock mode): registration, login, logout and re-login with redirect back to the requested page; template → generate → regenerate → save; completing and reopening tasks; AI breakdown to checklist; making tasks overdue → health changes to Behind Schedule → adapt preview with infeasible deadline → extend → accept a split → apply; Today, Dashboard and Analytics with seeded data; light theme; and phone-width layout.

**Not verified here:** live Gemini responses (no API key was available). The live path is covered by tests with a fake client, but should be smoke-tested once a key is configured.

## Deployment (Vercel + Render + MongoDB Atlas)

1. **MongoDB Atlas:** create a free cluster and a database user, allow network access from Render, and copy the connection string. Atlas runs as a replica set, so multi-document writes (saving a roadmap, applying an adaptation, deleting a goal) run in **transactions** automatically.
2. **Render (API):** create a new Web Service from the repo with root directory `server`, build command `npm install`, start command `npm start`, and health check path `/api/health`. Set the environment variables `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `CLIENT_ORIGIN=https://<your-app>.vercel.app`, and optionally `GEMINI_API_KEY` and `GEMINI_MODEL`.
3. **Vercel (web):** import the repo with root directory `client` and the Vite preset (build `npm run build`, output `dist`). Edit `client/vercel.json` and replace `YOUR-RENDER-SERVICE` with your Render hostname. Vercel then proxies `/api/*` to Render, so the auth cookie is first-party and works in browsers that block third-party cookies. Leave `VITE_API_URL` unset.

**Production authentication:** the session is an HTTP-only JWT cookie (`Secure`, `SameSite=None` in production, 7-day expiry). Through the Vercel rewrite it behaves as same-site. If you call the Render URL directly instead (`VITE_API_URL=https://…onrender.com/api`), add the Vercel origin to `CLIENT_ORIGIN`. Be aware that some browsers block third-party cookies, which is why the rewrite is recommended.

## Security notes

- Passwords are hashed with bcrypt (cost 12). Unknown emails are compared against a dummy hash to avoid timing-based account discovery.
- The JWT is kept in an HTTP-only cookie and never exposed to JavaScript. Each request re-loads the user, so deleted users lose access immediately.
- **CSRF:** cookies are `SameSite`, and state-changing requests must carry a custom `X-Requested-With` header (which cross-origin pages can't send without passing the CORS allow-list) plus an allow-listed `Origin` when present.
- Helmet headers, a restricted CORS allow-list, a 200 kB JSON limit, Zod validation on every body and query, ownership checks on every resource, and rate limits on auth and AI.
- Environment validated at boot. No secrets in code. Error logs omit request bodies. The Gemini key never leaves the server.

## Known limitations

- **No live Gemini verification in this build environment.** The integration follows the current `@google/genai` SDK and is tested with a fake client. Confirm `GEMINI_MODEL` is available to your key.
- The scheduler treats every day as available. There are no weekday-only schedules or per-day availability yet (constraints are passed to the AI as text).
- Daily budgets are per goal. Today's capacity is the sum across active goals, and adaptation balances one goal at a time.
- Tasks are indivisible units in scheduling (except that tasks longer than a day carry over). Packing can leave small gaps, and splitting suggestions exist for that.
- Mock mode output is template-based. It is realistic in shape but not personalised beyond category, topic, time budget and experience level.
- Without a replica set (e.g. a default local `mongod`), multi-document writes are ordered and compensated rather than transactional.
- No email verification, password reset, OAuth or account deletion (out of scope for v1).
