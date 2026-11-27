# Task Manager — A Beginner's Guide

**What this is:** the back-end of a todo app. A server (built with Spring Boot, a Java
framework) that stores tasks in a database and lets many users log in and manage **only
their own** tasks. There is no screens/buttons yet — that's the next step (React). For
now, the "front-end" is you sending HTTP requests with a tool like `curl` or Postman.

**What you'll learn from this guide:**

1. How the whole thing fits together (in plain words)
2. How to run it
3. How to test it three ways: automated tests, a guided manual walkthrough, and
   "break it on purpose"
4. What every API endpoint does, why, and how to call it
5. Where the code lives and what each part is for

> **If you know a little Spring already:** Controllers receive HTTP requests, Services
> hold the rules, Repositories talk to the database. That's the whole pattern used
> here; everything below follows it.

---

## 1. The big picture (2 minutes)

```
You (curl / Postman / later, the React app)
   │
   │  send HTTP requests like "GET /api/tasks"
   ▼
Spring Boot server  (port 8080)
   │  1. A security filter checks your "access token" (see §4)
   │  2. The Controller receives the request
   │  3. The Service applies the rules (e.g. "only your tasks")
   │  4. The Repository reads/writes the database
   ▼
PostgreSQL database (Neon, cloud; H2 in-memory for tests)
```

Three ideas make everything click:

- **Stateless:** the server remembers nothing between requests. Every request must
  prove who you are by carrying a token. There is no "logged in" session on the server.
- **Owner scoping:** every database query secretly adds `WHERE owner = <you>`. The
  "you" comes from your token, never from what you type. So you physically cannot
  see or touch anyone else's data.
- **Soft delete:** deleting a task doesn't delete the row; it sets a `deleted_at`
  timestamp (= "in the trash"). Lists hide trashed rows. Restore = remove the
  timestamp; purge = really delete.

### The things this app stores (the data model)

- **User** — an account (email + hashed password + display name). Everything below
  belongs to exactly one user.
- **Project ("folder")** — a named, colored bucket for *your* tasks, e.g. "Work" or
  "Home". A task sits in at most one folder. Deleting a folder does **not** delete its
  tasks; they simply become "no folder" again. There is no sharing in v1 — folders are
  per person.
- **Task** — the todo itself: title, description, status (`TODO` → `IN_PROGRESS` →
  `DONE`), priority (`LOW`/`MEDIUM`/`HIGH`/`URGENT`), start & due dates, notes, tags,
  folder, display order, and created/updated/completed/deleted timestamps.
- **Tag** — not a separate thing you manage; just labels on tasks (`work`, `home`).
  `GET /api/tags` lists the distinct ones you actually use.

---

## 2. Small glossary (read once, skip after)

| Word | Plain meaning |
|---|---|
| API | The set of URLs the server answers. "Call the API" = send an HTTP request. |
| Endpoint | One specific URL + method (e.g. `POST /api/auth/login`). |
| JSON | The text format we send/receive: `{"name": "value"}`. |
| Header | Extra info sent with a request (auth, content type). |
| `Authorization: Bearer <token>` | The header that carries your access token. |
| Access token (JWT) | A short-lived (15 min) signed note that says "this request is from user #5". Anyone can read it; nobody can fake it without the server's secret. |
| Refresh token | A long-lived (14 days) secret that lives in a cookie and is only used to get new access tokens. |
| Cookie | A small file the browser stores and sends back automatically. Ours is `httpOnly` (JavaScript can't read it) and scoped to the `/api/auth` paths, so both the refresh and logout endpoints receive it. |
| BCrypt | A slow, salted one-way password hash. The server never stores your real password. |
| DTO | A plain Java class that is exactly the JSON shape an endpoint accepts/returns. Entities are never exposed directly. |
| 200 / 201 / 204 | OK / created / success-with-no-body. |
| 400 / 401 / 404 / 409 / 429 | Bad request / not logged in / not found / conflict (duplicate) / too many attempts. |
| H2 vs Neon | H2 = tiny in-memory database used by tests (no setup). Neon = real cloud Postgres the app uses when you run it. |
| Actuator | Built-in Spring endpoints like `/actuator/health` for "is it alive?" checks. |

---

## 3. Run it

**You need:** Java 21, and the project folder. Maven comes with the wrapper
(`mvnw`), so you don't need to install anything else.

```bash
# Linux / macOS / Git Bash on Windows
./mvnw spring-boot:run      # starts the server on http://localhost:8080

# Windows PowerShell
.\mvnw.cmd spring-boot:run
```

Wait for `Started TaskManagerApplication`. (Needs the Neon database in
`application.properties` to be reachable. Tests don't need it — they use H2.)

> ⚠️ The DB password and JWT secret in `application.properties` are dev placeholders,
> hardcoded on purpose for learning. Move them to environment variables before any
> real deployment.

Stop the server with `Ctrl+C`.

---

## 4. How login actually works (the logic, in plain steps)

1. You `POST /api/auth/login` with email + password.
2. The server finds your row, compares your password with the stored BCrypt hash.
3. If it matches, it creates two things:
   - an **access token** (JWT, 15 min) sent back in the JSON body,
   - a **refresh token** (random UUID, 14 days) sent back in a cookie scoped to
     `/api/auth`, so both the refresh and logout endpoints receive it.
4. You send the access token as `Authorization: Bearer …` on every other request.
5. When it expires (after 15 min), call `/api/auth/refresh` — the cookie goes along
   automatically — and you get a fresh access token **and** a fresh refresh cookie.
   (This is "rotation": each refresh token works once.)
6. If someone steals a refresh token and uses it *after* you already used it, the
   server assumes theft and revokes the whole family → everyone is logged out. That's
   the alarm.

Logout = revoke that family + clear the cookie.

---

## 5. Test #1 — the automated tests (do this first, ~1 minute)

```bash
./mvnw clean test        # PowerShell: .\mvnw.cmd clean test
```

You should end with:

```
Tests run: 24, Failures: 0, Errors: 0, Skipped: 0
BUILD SUCCESS
```

What they cover (24 checks across 7 classes):

| Class | Checks, in plain words |
|---|---|
| `AuthApiTest` (7) | register → login → see profile → change password; refresh rotates tokens and a reused token kills the family; logout works; login rate limit; changing the password kills other sessions; the refresh cookie's path covers both refresh and logout; health is public |
| `JwtServiceTest` (3) | tokens round-trip; a tampered or expired token is rejected |
| `RefreshTokenServiceTest` (1) | rotation works; reuse revokes the family |
| `TaskApiTest` (8) | full task life (create→read→edit→done→trash→restore→purge); users can't touch each other's tasks; filters/sort/pagination; overdue filter; bulk; CSV export; stats; tags; move task between folders / remove it from its folder |
| `ProjectApiTest` (3) | project CRUD + live task counts; duplicate names rejected; deleting a folder unassigns tasks; per-user isolation; colors must be hex |
| `TaskRepositoryTest` (1) | owner scoping and soft delete at the database layer |
| `TaskManagerApplicationTests` (1) | the app starts up |

Tests run on H2 (in-memory), never touch Neon, and roll back their data.

Run one class only:

```bash
./mvnw test -Dtest=TaskApiTest
```

---

## 6. Test #2 — drive the API yourself (guided walkthrough)

Open a terminal (**Git Bash recommended**; on Windows PowerShell see the note below).
Pick any folder for `cookies.txt`.

> **PowerShell note:** `curl` there is a different command. Either use Git Bash,
> prefix with `curl.exe`, or use Postman/Bruno instead (same URLs, same bodies —
> just fill the fields; set header `Authorization: Bearer <token>`).

### Step 0 — health check

```bash
curl localhost:8080/actuator/health
```

Expect: `{"status":"UP"}` … means the server and database are fine.

### Step 1 — register

```bash
curl -i -X POST localhost:8080/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"you@x.com","password":"password123","displayName":"You"}'
```

Expect `201` + `{"id":1,"email":"you@x.com","displayName":"You"}`.
Logic: email must be new (case-insensitive), password ≥8 chars, name required.
Repeat → `409 Email already registered`.

### Step 2 — login (this is the important one)

```bash
curl -i -X POST localhost:8080/api/auth/login -c cookies.txt \
  -H 'Content-Type: application/json' \
  -d '{"email":"you@x.com","password":"password123"}'
```

Expect `200` with:

```json
{"accessToken":"eyJhbGciOi…","tokenType":"Bearer","expiresInSeconds":900}
```

…and in the headers: `Set-Cookie: refresh_token=…; HttpOnly; Path=/api/auth; …`
(`-c cookies.txt` saves that cookie for later.)

Copy the token and set it once:

```bash
TOKEN=paste-the-accessToken-here        # Git Bash
# PowerShell: $TOKEN="paste-the-accessToken-here"
```

Wrong password → `401 Invalid email or password`. Five wrong tries → `429` for 15 min.

### Step 3 — who am I

```bash
curl localhost:8080/api/auth/me -H "Authorization: Bearer $TOKEN"
```

Expect your profile. No token → `401`. This proves the Bearer header works.

### Step 4 — create a project (folder)

```bash
curl -i -X POST localhost:8080/api/projects \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"name":"Work","color":"#4f46e5"}'
```

Expect `201` + `{"id":1,"name":"Work","color":"#4f46e5","createdAt":"…","taskCount":0}`.
Same name again → `409`.

### Step 5 — create a task in it

```bash
curl -i -X POST localhost:8080/api/tasks \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"title":"Write report","projectId":1,"priority":"HIGH","dueDate":"2026-11-30","tags":["work"]}'
```

Expect `201` + the task JSON. Notice `status` is `TODO` and `priority` `MEDIUM` by
default; `tags` come back lowercased. Creating with `"status":"DONE"` would also
stamp `completedAt` right away. You can also pass `displayOrder` (a number) if you
want manual ordering instead of newest-first.

### Step 6 — list, search, filter, sort, page

```bash
curl "localhost:8080/api/tasks" -H "Authorization: Bearer $TOKEN"
```

Add any of these query params (they combine with AND):

| Param | Effect |
|---|---|
| `q=report` | keyword in title/description/notes (case-insensitive) |
| `status=DONE` / `priority=HIGH` | exact match |
| `projectId=1` / `tag=work` | folder / tag filter |
| `dueBefore=2026-11-30` / `dueAfter=2026-01-01` | due-date range (inclusive) |
| `overdue=true` | only tasks whose due date already passed and aren't DONE |
| `includeTrash=true` | show trashed too (default hides them) |
| `page=0&size=5&sort=dueDate,asc` | pagination (page starts at 0) + sort |

Try: `curl "localhost:8080/api/tasks?status=TODO&sort=dueDate,asc" -H "Authorization: Bearer $TOKEN"`

Response shape: `{"content":[…tasks…],"page":0,"size":20,"totalElements":1,"totalPages":1}`.
Unknown sort field → `400 Unknown sort field`.

### Step 7 — edit (PATCH)

```bash
curl -i -X PATCH localhost:8080/api/tasks/1 \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"title":"Write quarterly report"}'
```

Only what you send changes; anything you leave out stays. Blank title → `400`.
To move the task into a folder, send `"projectId": <id>` (must be yours); send
`"projectId": 0` to take it out of its folder.

### Step 8 — complete it

```bash
curl -i -X PATCH localhost:8080/api/tasks/1 \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"status":"DONE"}'
```

Expect `completedAt` filled in. Patching back to `TODO` clears it.

### Step 9 — trash, restore, purge

```bash
curl -i -X DELETE localhost:8080/api/tasks/1 -H "Authorization: Bearer $TOKEN"   # → 204, now in trash
curl "localhost:8080/api/tasks/trash" -H "Authorization: Bearer $TOKEN"           # → it's here
curl localhost:8080/api/tasks -H "Authorization: Bearer $TOKEN"                   # → not here
curl -i -X POST localhost:8080/api/tasks/1/restore -H "Authorization: Bearer $TOKEN"  # → back
curl -i -X DELETE localhost:8080/api/tasks/1 -H "Authorization: Bearer $TOKEN"   # → trash again
curl -i -X DELETE localhost:8080/api/tasks/1/purge -H "Authorization: Bearer $TOKEN"  # → gone forever
```

Logic: restore/purge only work on trashed rows (`404` otherwise).

### Step 10 — bulk actions

```bash
curl -i -X POST localhost:8080/api/tasks/bulk/complete \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"ids":[1,2,3]}'        # → {"count":N} — only YOUR non-trashed ids count
```

`/api/tasks/bulk/delete` works the same but trashes them.

### Step 11 — your tags

```bash
curl localhost:8080/api/tags -H "Authorization: Bearer $TOKEN"   # → ["home","urgent","work"]
```

Distinct, sorted, from non-trashed tasks only.

### Step 12 — stats

```bash
curl localhost:8080/api/stats/overview -H "Authorization: Bearer $TOKEN"
```

```json
{"active":1,"overdue":0,"doneThisWeek":1,"total":2,"trashed":0}
```

- `active` = not trashed, not DONE
- `overdue` = not trashed, not DONE, due date before today
- `doneThisWeek` = completed during this UTC week
- `total` / `trashed` = self-explanatory

```bash
curl "localhost:8080/api/stats/series?days=3" -H "Authorization: Bearer $TOKEN"
```

→ one zero-filled bucket per day for the last 3 days:
`[{"date":"2026-11-15","completed":0}, …]`. `days` must be 1–90.

### Step 13 — export CSV

```bash
curl -o tasks.csv localhost:8080/api/tasks/export.csv -H "Authorization: Bearer $TOKEN"
cat tasks.csv
```

A file with header `id,title,status,priority,project,startDate,dueDate,notes,tags,createdAt`,
one row per non-trashed task, properly quoted when a field contains commas or quotes.

### Step 14 — change password

```bash
curl -i -X PATCH localhost:8080/api/auth/change-password \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"currentPassword":"password123","newPassword":"newPassword123"}'
```

`204` = done. Wrong current password → `401`. New password must be ≥8 chars.
For safety this also revokes every other session (their refresh cookies stop working).

### Step 15 — refresh the token

Wait 15 min (or just imagine it) — the token dies. Instead of logging in again:

```bash
curl -i -X POST localhost:8080/api/auth/refresh -b cookies.txt
```

→ new access token + new cookie. Works only because the cookie is sent to exactly
this path.

### Step 16 — logout

```bash
curl -i -X POST localhost:8080/api/auth/logout -b cookies.txt   # → 204
curl -i -X POST localhost:8080/api/auth/refresh -b cookies.txt # → 401 (family revoked)
```

✅ **You just exercised every feature.** Checklist: register/login/me, change
password, project CRUD, task CRUD, trash/restore/purge, filters+sort+pagination,
bulk, tags, stats (both), CSV, refresh, logout.

---

## 7. Test #3 — break it on purpose (see the safety rails)

| Try | Command (after step 2) | Expected | Why |
|---|---|---|---|
| No token | `curl localhost:8080/api/tasks` | `401` | filter rejects anonymous requests |
| Tampered token | change one letter in `$TOKEN` | `401` | signature no longer matches |
| Someone else's task | register a 2nd account, `GET /api/tasks/<their id>` with your token | `404` | owner scoping; 404 (not 403) hides that it exists |
| Reuse a refresh token | run `/api/auth/refresh` twice, then a third time | 3rd → `401` | reuse = theft alarm; family revoked |
| Bad email on register | `"email":"nope"` | `400` + `details` | validation |
| Unknown sort | `…/api/tasks?sort=bogus` | `400` | Spring can't find that column |

---

## 8. Endpoint directory (plain language)

All under `http://localhost:8080`. 🔒 = needs `Authorization: Bearer <token>`.

| Endpoint | In plain words |
|---|---|
| `POST /api/auth/register` | Make an account. Needs new email + password ≥8 + display name. |
| `POST /api/auth/login` | Exchange password for access token + refresh cookie. |
| `POST /api/auth/refresh` | Trade the (cookie) refresh token for a fresh pair. |
| `POST /api/auth/logout` | Burn the whole refresh family; clears cookie. |
| `PATCH /api/auth/change-password` 🔒 | Change it; must give the current one; logs out other sessions. |
| `GET /api/auth/me` 🔒 | Your own profile. |
| `GET /api/tasks` 🔒 | Your active tasks, with search/filters (incl. `overdue`)/sort/paging. |
| `POST /api/tasks` 🔒 | Create a task (`title` required; defaults applied; optional `displayOrder`). |
| `GET /api/tasks/{id}` 🔒 | Read one of yours. |
| `PATCH /api/tasks/{id}` 🔒 | Edit fields you send; nothing else changes. `projectId` moves folders (0 = none). |
| `DELETE /api/tasks/{id}` 🔒 | Move to trash. |
| `POST /api/tasks/{id}/restore` 🔒 | Bring back from trash. |
| `DELETE /api/tasks/{id}/purge` 🔒 | Delete forever. |
| `GET /api/tasks/trash` 🔒 | List your trash. |
| `GET /api/tasks/export.csv` 🔒 | Download all active tasks as CSV. |
| `POST /api/tasks/bulk/complete` 🔒 | Mark many DONE at once. |
| `POST /api/tasks/bulk/delete` 🔒 | Trash many at once. |
| `GET /api/tags` 🔒 | Every distinct tag you use. |
| `POST /api/projects` 🔒 | New folder (name + optional hex color). |
| `GET /api/projects` 🔒 | Your folders + how many active tasks each holds. |
| `PATCH /api/projects/{id}` 🔒 | Rename / recolor. |
| `DELETE /api/projects/{id}` 🔒 | Delete folder; its tasks keep living, just unassigned. |
| `GET /api/stats/overview` 🔒 | Dashboard numbers (active/overdue/done-this-week/total/trashed). |
| `GET /api/stats/series?days=N` 🔒 | Completions per day, last N days (1–90). |
| `GET /actuator/health` | `{"status":"UP"}` — public, for probes. |

Every error body looks like:

```json
{"timestamp":"…","status":400,"error":"Bad Request","message":"Validation failed",
 "path":"/api/tasks","details":["title: must not be blank"]}
```

---

## 9. Where the code lives (plain map)

| Path | Job |
|---|---|
| `config/SecurityConfig.java` | The rulebook: which URLs are public, CORS, BCrypt, stateless mode. |
| `config/JwtProperties.java` | Reads `app.jwt.*` settings. |
| `auth/JwtService.java` | Writes/reads the access token. |
| `auth/JwtAuthenticationFilter.java` | On every request: find the Bearer token, verify it, set "who you are". |
| `auth/AuthService.java` / `AuthController.java` | Register/login/refresh/logout/change-password logic + URLs. |
| `auth/RefreshTokenService.java` | Hashing, rotation, family revocation. |
| `auth/LoginAttemptGuard.java` | The 5-fails/15-min lockout. |
| `task/TaskController.java`, `TaskService.java`, `TaskRepository.java` | Task URLs → rules → database. |
| `project/…`, `stats/…`, `task/TagController.java` | Same three-layer pattern for folders, numbers, tags. |
| `shared/GlobalExceptionHandler.java` | Turns any exception into the one JSON error shape. |
| `shared/SecurityUtils.java` | "Who is the caller?" — always from the token. |

Entity classes (`User`, `Task`, `Project`, `RefreshToken`) map to tables; DTOs
(`dto/` folders) are the exact JSON shapes the API shows the outside world.

---

## 10. Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| App won't start, DB errors | Neon unreachable / creds changed | Check `spring.datasource.*` in `application.properties` |
| `401` on everything | Missing/expired token | Send `Authorization: Bearer …`; refresh it |
| `409` on register | Email taken (even different case) | Use another email |
| `400` with `details` | Validation | Read the `details` array |
| `429` on login | 5 failed attempts | Wait 15 min (in-memory; restart resets it) |
| `500` on login, console says `cannot execute INSERT in a read-only transaction` | A method annotated `@Transactional(readOnly = true)` tried to write | Don't mark a method read-only if it writes (fixed in `AuthService.login`; H2 ignores the flag, Postgres doesn't) |
| `curl` misbehaves in PowerShell | PS `curl` = `Invoke-WebRequest` | Use Git Bash or `curl.exe` |
| Port 8080 busy | Something else runs there | Stop it, or set `server.port=8081` |

---

## 11. Known limits & what's next

- Secrets + DB password hardcoded (dev only) → env vars in the Docker phase
- `ddl-auto=update` schema mode → Flyway migrations before production
- No HTTPS locally; rate-limit memory only (no clustering); no backups/monitoring
  beyond `/actuator/health`
- OpenAPI is the static `openapi.yaml` (runtime generation via springdoc still
  deferred pending a Boot 4 compatibility check)
- Frontend not built — this API is the contract it will consume

The v1 **feature** set itself is complete (CSV *import* was cut on purpose; reminders,
subtasks, recurrence are v2).

One honest caveat: the tests run on H2, which is *close* to Postgres but not identical.
Example: H2 ignores `@Transactional(readOnly = true)` on a method that writes, so a
login bug like the one above sailed through all 22 tests and only failed on the real
database. The Testcontainers-Postgres phase (roadmap step 4) exists exactly to close
that gap.

---

## 12. Frontend implementation (the React app)

The front-end is a React + TypeScript SPA built with Vite. It lives in the `frontend/`
directory and consumes the Spring Boot API on `http://localhost:8080`.

### Stack & conventions

- **UI**: Vite + React 18 + TypeScript (strict mode), Tailwind CSS (light/dark),
  Recharts for stats, Lucide icons
- **Routing**: React Router v6 (routes: `/`, `/login`, `/register`, `/projects`, `/settings`)
- **Data**: TanStack React Query (data fetching, caching, pagination), Context API
  (auth state)
- **HTTP**: Axios with interceptors for Bearer token injection and auto-refresh on 401

> The full implementation plan is in `.claude/plans/now-we-should-start-eager-magpie.md`.

### The screens (Phase 1)

| Screen | What the user does | API calls |
|---|---|---|
| Login / Register | sign in or create an account | `POST /api/auth/login`, `POST /api/auth/register` |
| Dashboard | glance at the day | `GET /api/stats/overview`, `GET /api/stats/series?days=7` |
| Task list (main) | search, filter (incl. overdue), sort, page, bulk-select, CSV export | `GET /api/tasks…`, `POST /api/tasks/bulk/complete`, `POST /api/tasks/bulk/delete`, `GET /api/tasks/export.csv` |
| Task editor (modal) | create / edit a task | `POST /api/tasks`, `PATCH /api/tasks/{id}` |
| Trash | restore or permanently delete | `GET /api/tasks/trash`, `POST …/restore`, `DELETE …/purge` |
| Projects page | manage colored folders | `GET /api/projects`, `POST /api/projects`, `PATCH /api/projects/{id}`, `DELETE /api/projects/{id}` |
| Settings | change password, log out | `PATCH /api/auth/change-password`, `POST /api/auth/logout` |

### How the pieces talk to each other

1. Vite dev server on :5173 proxies `/api` → :8080 (CORS already allows exactly this origin).
2. On login, keep the access token **in memory only** (React state/context — never
   localStorage). Send it as `Authorization: Bearer …` on every call.
3. Wrap your fetch client: on any `401`, call `POST /api/auth/refresh` once (the cookie
   rides along automatically), then retry; if that fails too → back to Login.
4. Small UX notes: folder colors → colored chips; tags → pills from `GET /api/tags`;
   dashboard → 5 stat cards + a tiny bar chart from `/series`; "overdue" filter →
   `?overdue=true`.

### Out-of-box features added in Phase 1

- Dark mode toggle (localStorage persists the choice)
- Quick-complete (double-click a task row or press `Space` to toggle DONE)
- Due date inline editing (enter `2026-12-25` directly in the date field)
- Keyboard shortcuts: `Ctrl/Cmd + K` to focus search, `N` to create new task
- Bulk-select with `Shift + click` for range selection
- Columns reorderable via drag (displayOrder field)
- Projects sidebar (collapsible) with live task counts
- Trash with batch restore/purge
- Settings modal with password change (validates current, 8+ char requirement)

---

## 13. Ready-made tools: OpenAPI file + Postman collection

Two files in the repo root save you typing (and keep the docs honest — both were
generated/verified against the real controllers):

- **`openapi.yaml`** — the full API contract: every endpoint, every field, every
  status code, with examples. Open it at <https://editor.swagger.io> to browse it
  like a website, or import it into Postman / Insomnia / any code generator.
- **`postman_collection.json`** — every endpoint as a clickable request, already
  grouped into Auth / Tasks / Projects / Tags / Stats / Actuator folders.
  Import it (Postman: File → Import), then:
  (Your Postman workspace already holds the same collection in Postman's own YAML
  format under `Task Manager API/` — the JSON is the portable, git-friendly copy.)
  1. Run **Register** once (running it again gives 409 — expected).
  2. Run **Login** — it saves your token into `accessToken` automatically.
  3. Run **Create project**, then **Create task** — they save `projectId` / `taskId`
     so the edit/restore/purge requests work without typing ids.
  4. Everything else just works. The refresh cookie is kept by Postman itself, so
     **Refresh** and **Logout** need no setup.

> No Postman? The same flow works with the curl commands in §6 — the collection is
> just the clicky version of that.

**Roadmap:** tests hardening → React+TS frontend (Vite on :5173) → `git init` →
Docker → free-tier cloud → later k3s, CI/CD, v2 features (subtasks, recurrence,
reminders).

---

## Frontend technical reference

### Project structure

```
frontend/
├── src/
│   ├── api/           # Axios instance (authInterceptor.ts) + typed hooks
│   ├── auth/          # useLogin, useRegister, useRefresh, useLogout hooks
│   ├── components/    # Shared: Button, Card, Checkbox, Dialog, Loading, ModeToggle
│   ├── contexts/      # AuthContext (state, login, logout, refresh, isAuthenticated)
│   ├── layout/        # AppShell (sidebar + header), ProtectedRoute
│   ├── pages/         # Dashboard, Login, Register, Projects, Settings, Tasks, Trash
│   ├── types/         # Task, Project, Stats, DTO interfaces (from backend)
│   └── index.css     # Tailwind base + dark mode classes
├── vite.config.ts     # Proxy `/api` → `http://localhost:8080`
└── postcss.config.js  # Tailwind + autoprefixer
```

### Data types (TypeScript interfaces)

All types mirror the backend DTOs exactly:

```typescript
interface Task {
  id: number;
  title: string;
  description?: string;
  status: 'TODO' | 'IN_PROGRESS' | 'DONE';
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  startDate?: string;   // ISO date (YYYY-MM-DD)
  dueDate?: string;
  notes?: string;
  tags: string[];
  projectId?: number;
  projectName?: string;
  displayOrder: number;
  completedAt?: string;
  deletedAt?: string;
  createdAt: string;
  updatedAt: string;
}

interface Project {
  id: number;
  name: string;
  color: string;  // hex like '#4f46e5'
  createdAt: string;
  taskCount: number;  // only on list endpoints
}

interface Stats {
  active: number;
  overdue: number;
  doneThisWeek: number;
  total: number;
  trashed: number;
}

interface AuthResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresInSeconds: number;  // always 900 (15 min)
}
```

### Axios setup (`src/api/axios.ts`)

```typescript
const api = axios.create({ baseURL: '/api' });

// Inject Bearer token from auth context on every request
api.interceptors.request.use((config) => {
  const token = authContext.accessToken;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// On 401, try refresh once, then retry original request
let isRefreshing = false;
let pendingRequests: ((token: string) => void)[] = [];

api.interceptors.response.use(
  (res) => res,
  async (err) => {
    if (err.response?.status !== 401) return Promise.reject(err);
    if (!isRefreshing) {
      isRefreshing = true;
      const { accessToken, refreshToken } = await authContext.refresh();
      isRefreshing = false;
      pendingRequests.forEach(cb => cb(accessToken));
      pendingRequests = [];
    }
    return new Promise((resolve) => {
      pendingRequests.push((token) => {
        err.config.headers.Authorization = `Bearer ${token}`;
        resolve(axios(err.config));
      });
    });
  }
);
```

### AuthContext (`src/context/AuthContext.tsx`)

- **State**: `accessToken`, `user`, `isLoading`
- **Functions**: `login(credentials)`, `register(data)`, `logout()`, `refresh()`
- **Storage**: Access token stored in React state only (never localStorage)
- **Initialization**: On app load, call `refresh()` if a refresh token cookie exists

### React Query hooks

```typescript
// src/tasks/queries.ts
export const useTasks = (query: TaskQuery) => useQuery(['tasks', query], () =>
  api.get('/tasks', { params: query }).then(r => r.data)
);

export const useCreateTask = () => useMutation(api.post, {
  onSuccess: () => queryClient.invalidateQueries(['tasks'])
});

export const useToggleComplete = (id: number) => useMutation(
  () => api.patch(`/tasks/${id}`, { status: 'DONE' }),
  { onSuccess: () => queryClient.invalidateQueries(['tasks']) }
);
```

### ProtectedRoute component

```tsx
export function ProtectedRoute({ children }: { children: JSX.Element }) {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return <Loading />;
  return isAuthenticated ? children : <Navigate to="/login" />;
}
```

### Tailwind dark mode

Configure `vite.config.ts`:

```js
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: '/',
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://localhost:8080', secure: false, changeOrigin: true }
    }
  }
});
```

`tailwind.config.cjs`:

```js
module.exports = {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: { extend: {} },
  plugins: []
};
```

### Running the frontend

```bash
cd frontend
npm install
npm run dev      # http://localhost:5173
npm run build    # production build
npm run preview  # preview build locally
```

### Error handling

- 401 → auto-refresh (see axios interceptor)
- 403/404 → show error toast, don't redirect (we hide existence for 404)
- Validation errors → `details` array displayed inline next to fields
- Network errors → "could not reach server" banner with retry button

### Testing the frontend

1. Run the backend: `./mvnw spring-boot:run`
2. Run the frontend: `npm run dev`
3. Open browser DevTools → Network tab → verify Bearer header on requests
4. Manually test: register → login → create task → set due date → complete → trash → restore → CSV export

---

## Appendix: Environment variables

### Backend (`.env` at project root or `backend/`)

| Variable | Required | Default | Description |
|---|---|---|---|
| `SPRING_DATASOURCE_URL` | yes | — | JDBC URL to PostgreSQL |
| `SPRING_DATASOURCE_USERNAME` | yes | — | DB user |
| `SPRING_DATASOURCE_PASSWORD` | yes | — | DB password |
| `APP_JWT_SECRET` | yes | — | ≥32-byte secret for signing JWTs |
| `APP_JWT_ACCESS_TOKEN_TTL` | no | `15m` | Access token lifetime |
| `APP_JWT_REFRESH_TOKEN_TTL` | no | `14d` | Refresh token lifetime |
| `APP_AUTH_REFRESH_COOKIE_SECURE` | no | `false` | If `true`, cookie is HTTPS-only |

### Frontend (`.env` in project root)

| Variable | Required | Default | Description |
|---|---|---|---|
| `VITE_API_PROXY` | no | `http://localhost:8080` | Backend URL for dev proxy |

The frontend reads `.env` only for Vite build-time variables (prefixed `VITE_`).

---

## Frontend API reference (mirror of backend)

All endpoints under `http://localhost:8080`. 🔒 = needs `Authorization: Bearer <token>`.

| Endpoint | In plain words |
|---|---|
| `POST /api/auth/register` | Make an account. Needs new email + password ≥8 + display name. |
| `POST /api/auth/login` | Exchange password for access token + refresh cookie. |
| `POST /api/auth/refresh` | Trade the (cookie) refresh token for a fresh pair. |
| `POST /api/auth/logout` | Burn the whole refresh family; clears cookie. |
| `PATCH /api/auth/change-password` 🔒 | Change it; must give the current one; logs out other sessions. |
| `GET /api/auth/me` 🔒 | Your own profile. |
| `GET /api/tasks` 🔒 | Your active tasks, with search/filters (incl. `overdue`)/sort/paging. |
| `POST /api/tasks` 🔒 | Create a task (`title` required; defaults applied; optional `displayOrder`). |
| `GET /api/tasks/{id}` 🔒 | Read one of yours. |
| `PATCH /api/tasks/{id}` 🔒 | Edit fields you send; nothing else changes. `projectId` moves folders (0 = none). |
| `DELETE /api/tasks/{id}` 🔒 | Move to trash. |
| `POST /api/tasks/{id}/restore` 🔒 | Bring back from trash. |
| `DELETE /api/tasks/{id}/purge` 🔒 | Delete forever. |
| `GET /api/tasks/trash` 🔒 | List your trash. |
| `GET /api/tasks/export.csv` 🔒 | Download all active tasks as CSV. |
| `POST /api/tasks/bulk/complete` 🔒 | Mark many DONE at once. |
| `POST /api/tasks/bulk/delete` 🔒 | Trash many at once. |
| `GET /api/tags` 🔒 | Every distinct tag you use. |
| `POST /api/projects` 🔒 | New folder (name + optional hex color). |
| `GET /api/projects` 🔒 | Your folders + how many active tasks each holds. |
| `PATCH /api/projects/{id}` 🔒 | Rename / recolor. |
| `DELETE /api/projects/{id}` 🔒 | Delete folder; its tasks keep living, just unassigned. |
| `GET /api/stats/overview` 🔒 | Dashboard numbers (active/overdue/done-this-week/total/trashed). |
| `GET /api/stats/series?days=N` 🔒 | Completions per day, last N days (1–90). |
| `GET /actuator/health` | `{"status":"UP"}` — public, for probes. |

### Request/response examples

**Login request:**
```json
{ "email": "you@example.com", "password": "password123" }
```

**Login response:**
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "tokenType": "Bearer",
  "expiresInSeconds": 900,
  "refreshToken": "uuid-token-in-cookie"  // HttpOnly cookie, not in body
}
```

**Create task request:**
```json
{
  "title": "Write report",
  "description": "Q4 summary for investors",
  "projectId": 1,
  "priority": "HIGH",
  "dueDate": "2026-11-30",
  "tags": ["work", "urgent"],
  "displayOrder": 0
}
```

**Task response:**
```json
{
  "id": 1,
  "title": "Write report",
  "description": "Q4 summary for investors",
  "status": "TODO",
  "priority": "HIGH",
  "startDate": null,
  "dueDate": "2026-11-30",
  "notes": null,
  "tags": ["urgent", "work"],
  "projectId": 1,
  "projectName": "Work",
  "displayOrder": 0,
  "completedAt": null,
  "deletedAt": null,
  "createdAt": "2026-11-27T12:00:00Z",
  "updatedAt": "2026-11-27T12:00:00Z"
}
```

### Query parameters for GET /api/tasks

| Param | Type | Effect |
|---|---|---|
| `q` | string | Full-text search in title/description/notes |
| `status` | `TODO` \| `IN_PROGRESS` \| `DONE` | Exact status filter |
| `priority` | `LOW` \| `MEDIUM` \| `HIGH` \| `URGENT` | Exact priority filter |
| `projectId` | number | Folder filter (0 = no folder) |
| `tag` | string | Tag filter |
| `dueBefore` | ISO date | Tasks due on/before this date |
| `dueAfter` | ISO date | Tasks due on/after this date |
| `overdue` | boolean | Only overdue (due < today, not DONE) |
| `includeTrash` | boolean | Include trashed tasks (default: false) |
| `page` | number | Page index (0-based) |
| `size` | number | Page size (default: 20) |
| `sort` | `field,direction` | Sort by field, `asc` or `desc` (e.g., `dueDate,asc`) |

---

## Frontend troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Blank page on load | TypeScript error in build | Check console, run `npm run dev` |
| 401 on every request | Access token undefined | Check AuthContext state, ensure login completed |
| Auto-refresh not working | 401 interceptor not firing | Verify Axios instance is used, check Network tab |
| Dark mode not persisting | localStorage unavailable | Check browser settings, verify `document.documentElement` class |
| Tailwind styles not applying | Purge config wrong | Restart dev server, check `tailwind.config.cjs` |
| Proxy not working | Vite config wrong | Verify `server.proxy` in `vite.config.ts` |
| Tags not showing in dropdown | `GET /api/tags` returning empty | Ensure at least one non-trashed task has tags |

---

## Roadmap & known limits

- **v1 complete**: Auth, Tasks, Projects, Stats, Trash, Settings, CSV export
- **v1.1** (next): Subtasks, recurrence, reminders, drag-and-drop reordering
- **Production prep**: HTTPS setup, rate-limiting headers, CI/CD pipeline
- **Known limits**: No task templates, no recurring tasks, no notifications, no shared projects

---

## License

MIT — feel free to fork and modify.
