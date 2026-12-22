# StudySprint — Student Study Planner

StudySprint is a responsive, light mint-green student study-planning web application built for a student capstone project. It helps students organize subjects, track study tasks and exam dates, generate an editable weekly revision plan, and monitor study progress on desktop, tablet, and mobile.

---

## How to Run Locally

No build step or package installation is required.

**Option 1 — Open directly**
Double-click `index.html` in your file explorer (all scripts load in order without ES module CORS issues).

**Option 2 — Local HTTP server (recommended)**
From the project folder, run:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000` in your browser. (You can also use the VS Code **Live Server** extension.)

---

## Capstone Modules

StudySprint is organized into **four distinct, separately accessible modules**, each with its own navigation link and dedicated page view (not combined onto one page):

1. **Dashboard and Settings** (`#dashboard` / `#settings` — `js/views/dashboard.js`, `js/views/settings.js`)
   - Clean sub-tab switcher between **Dashboard** and **Settings** (plus a clickable profile chip in the sidebar to jump straight to Settings).
   - **Dashboard:** Personalized greeting with today's date, quick-action buttons (**Add Task**, **Add Subject**, **View Study Plan**), summary cards (upcoming exams, pending tasks, completed tasks, weekly study hours vs. goal), today's study sessions (with inline completion toggle), upcoming deadlines, and a weekly planned vs. completed bar chart.
   - **Settings:** Profile editor, study goal defaults, JSON backup export/import, and confirmation-protected options to remove sample data, reset demo data, or clear all saved data.

2. **Subjects and Tasks** (`#subjects-tasks` — `js/views/subjectsTasks.js`)
   - Full create, edit, and delete support for subjects (with calm mint-harmonious accent colors) and study tasks.
   - Each task stores a title, subject, due date, estimated duration, priority (`low` / `medium` / `high`), notes, and completion status.
   - Live search plus filters for **subject**, **status** (including overdue), and **due date**, plus sorting.
   - Overdue tasks are highlighted gently in soft warm amber so they stand out without feeling alarming.

3. **Revision Planner** (`#revision-plan` — `js/views/revisionPlanner.js`, `js/planner.js`)
   - Add, edit, and delete exams with subject, date, notes, and a days-remaining countdown.
   - Configure available study days, approximate daily study time (with live weekly capacity updates), and preferred session block length.
   - **Generate Weekly Plan** creates a *suggested* schedule that spreads study blocks across available days, respects your daily budget, and gives earlier exams and urgent tasks higher priority while preserving already-completed sessions.
   - Switch between board (by day) and list views, mark sessions complete, edit/reschedule, add custom sessions, or delete them.

4. **Progress Tracking** (`#progress` — `js/views/progress.js`, `js/charts.js`)
   - Date range selector (**This Week**, **Last Week**, **4 Weeks**, **All Time**).
   - Accessible SVG donut chart for completed vs. pending vs. overdue tasks.
   - Grouped bar chart comparing planned vs. completed study hours over the past 4 weeks.
   - Per-subject progress bars showing task completion percentage and study hours.

---

## Project Structure

```text
├── index.html                  # App shell, navigation, modal root & script order
├── css/styles.css              # Light mint design system & responsive layouts
├── js/
│   ├── icons.js                # Inline SVG icons (no external icon CDN required)
│   ├── utils.js                # Local-date helpers, formatting & HTML escaping
│   ├── data.js                 # Schema constants & dynamic sample data generator
│   ├── storage.js              # localStorage repository & backend replacement guide
│   ├── planner.js              # Weekly revision schedule generator
│   ├── charts.js               # Accessible SVG charts (bar + donut)
│   ├── modals.js               # Modal dialogs, confirm prompts & toasts
│   ├── app.js                  # Hash router, state controller & CRUD modals
│   └── views/
│       ├── dashboard.js
│       ├── subjectsTasks.js
│       ├── revisionPlanner.js
│       ├── progress.js
│       └── settings.js
├── render.yaml                 # Render Static Site deployment blueprint
└── README.md
```

---

## Where Data Is Stored

All data is stored locally in the browser using **`localStorage`** under the key `studysprint_state_v1`. On first launch, realistic sample data (relative to today's date) is loaded automatically so every module can be demonstrated immediately.

### Replacing Local Storage with a Backend Later

All persistence is centralized in `js/storage.js`:
- Replace `storage.load()` with a `fetch('/api/study-data')` call returning the same JSON structure.
- Replace `storage.save(state)` with a `PUT /api/study-data` call (or granular REST endpoints per resource: `/api/subjects`, `/api/tasks`, `/api/exams`, `/api/sessions`).
- Never place database passwords, API keys, or JWT secrets in frontend JavaScript files.

---

## Honest Limitations

- **Browser-local storage only:** Data persists across refreshes in the same browser/device, but does not sync across devices. Clearing site data removes saved items unless you export a JSON backup first.
- **No real accounts or authentication:** The profile name and course in Settings are local display preferences, not user login credentials.
- **No cloud sync, email reminders, or push notifications:** StudySprint does not send emails, texts, or background notifications.
- **Suggested planner heuristic:** The revision planner uses a transparent client-side priority algorithm (exam proximity, task deadline, priority, daily budget). It is a starting suggestion that students should review and adjust.

---

## Deploying on Render

Because StudySprint is a **frontend-only static web application** (HTML, CSS, JS) with no build step, backend server, or database, it should be deployed as a **Render Static Site** (`type: web`, `runtime: static` in `render.yaml`). No environment variables or secrets are required.

### Option A — Deploy via Blueprint (`render.yaml`, recommended)
1. Push this project folder to a GitHub, GitLab, or Bitbucket repository.
2. Sign in to [Render](https://render.com) and click **New → Blueprint**.
3. Connect your repository and select the branch (usually `main`).
4. Render reads `render.yaml` automatically (Static Site, empty Build Command, Publish Directory `.`, fallback rewrite `/* → /index.html`, and security/cache headers).
5. Click **Apply** (or **Create Resources**) and wait for the status to show **Live**.

### Option B — Deploy Manually as a Static Site
1. Push this project folder to a GitHub, GitLab, or Bitbucket repository.
2. In Render, click **New → Static Site**.
3. Connect your repository and set:
   - **Name:** `studysprint` (or your preferred name)
   - **Branch:** `main`
   - **Build Command:** *(leave empty)*
   - **Publish Directory:** `.`
4. Click **Create Static Site**.
5. Optional: under **Redirects/Rewrites**, add a Rewrite rule with Source `/*` and Destination `/index.html`.

### Finding Your Public URL
Once Render finishes deploying and the service status shows **Live**, your public HTTPS URL (for example, `https://studysprint.onrender.com` or `https://studysprint-xxxx.onrender.com`) appears near the top left of the service page right under the service name.

### If You Add a Backend Later
If you later add user accounts, cloud sync, or a shared database (e.g., Node/Express, Django, or FastAPI):
- Deploy the backend as a **Render Web Service** (bound to host `0.0.0.0` and `process.env.PORT` / `$PORT`) plus a **Render PostgreSQL** database if needed.
- Store all secrets (such as `DATABASE_URL`, `SESSION_SECRET`, or SMTP credentials) in the Render Web Service's **Environment** tab as environment variables.
- Expose only the public API base URL (never secrets) to the frontend.
