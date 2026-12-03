# HSB BPO Core — Step-by-Step Implementation Plan (`c:\wamp64\www\NextJs\HSB_BPO_CORE`)

> **Target Workspace:** Clean greenfield build inside `c:\wamp64\www\NextJs\HSB_BPO_CORE`, preserving `Docs/` completely untouched.  
> **Technology Stack:** Next.js (App Router), TypeScript (`strict: true`), MySQL 8 (`hsb_bpo_core`), Prisma ORM, Auth.js v5 + Argon2id, Tailwind CSS v4, shadcn/ui, Zod, TanStack Query, `next-intl` (`fr` / `en`), `libphonenumber-js`, `papaparse`, `exceljs` (for `.xlsx`), `date-fns` + `date-fns-tz`, `pino`, `vitest`, `@playwright/test`.  
> **Forbidden Infrastructure:** No Redis, no BullMQ, no microservices, no Perfex modules.

---

## Phase Overview

| Phase | Scope | Key Deliverables |
| :---: | :--- | :--- |
| **Phase 0** | Deep Base 1 Audit & Blueprint Docs *(Current)* | `Docs/plan/01..06_*.md` reviewed and approved by user. |
| **Phase 1** | Foundation, Zero-Hardcode Config, MySQL Schema & Phone Crypto | Next.js project setup, ESLint architectural guardrails, Prisma schema + migration + seed, `AES-256-GCM` / `HMAC-SHA256` crypto, `/api/health`, unit & DB invariant tests. |
| **Phase 2** | Auth.js v5, RBAC & Single-Chokepoint Data Access | Argon2id login + DB lockout, per-request DB session validation, `leadRepo` scope chokepoint (`404` cross-scope), `/login` & burgundy `AppShell` (`fr`/`en`). |
| **Phase 3** | **Screen 1 — Agent Workbench (`/workbench`)** *(P0)* | 3-column workbench matching PNG 01, 4-tier priority queue, 6 outcomes, mandatory callback/RDV datetime, atomic `Save & Stay` & loop-free `Save & Next`, hydrated `sessionStorage` draft recovery, daily stats, safe `none` telephony card. |
| **Phase 4** | **Screen 2 — Leads Queue, Callbacks, Appointments & History** | `/leads` (with callback-date filter & latest-activity column), `/leads/[publicId]` + drawer + Add Note, single/bulk reassignment preserving history & transferring callbacks, `/callbacks` status actions, `/appointments` lifecycle (`CONFIRMED`/`COMPLETED`/`CANCELLED`/`NO_SHOW`), `/history`, masked Manager CSV export. |
| **Phase 5** | **Screen 5 — Import & Distribution (`/imports`)** | 4-step CSV + Excel (`.xlsx`) wizard matching PNG 05, header mapping, E.164 normalization, exact/possible duplicate review (cross-team redacted), manual & round-robin distribution, import history, safe rollback + **20-lead / 4-duplicate acceptance test**. |
| **Phase 6** | **Screen 3 — Commercial Pipeline / Kanban (`/pipeline`)** | 5 synchronized columns matching PNG 03 using the same `leads` table, drag-and-drop + accessible stage move, loss-reason modal, callback date preservation, audit events. |
| **Phase 7** | **Screen 4 — Manager Dashboard (`/dashboard`) & Admin Console** | RBAC-gated `/dashboard` matching PNG 04 (filters, genuine KPIs, honest `N/A` PBX calls, 7-day chart, priority alerts, agent table) + `/admin/users`, `/admin/campaigns`, `/admin/settings`, `/admin/audit-logs`. |
| **Phase 8** | **Astra Telephony Broker Integration** *(Approval Gate)* | Formal review & client approval → `call_sessions` + `users.sipExtension` migration → staging-only signed broker integration + Zoiper `ConnectedLine` check + verified CDR dashboard linkage. |
| **Phase 9** | **QA Hardening, E2E Acceptance Suite (A–I) & Handover** | Full Vitest + Playwright E2E suite, security/masking audit, production build, `DEPLOYMENT.md`, `ROLLBACK.md`, walkthrough test script. |

---

## Detailed Execution Plan Per Phase

### Phase 1 — Core Foundation, Database & Phone Crypto
- **Setup:** Initialize Next.js App Router + TypeScript strict + Tailwind v4 + shadcn/ui inside `c:\wamp64\www\NextJs\HSB_BPO_CORE`.
- **Guardrails (`eslint.config.mjs`):**
  1. Ban `@prisma/client` / `prisma` outside `src/server/repositories/`, `src/server/db/`, `prisma/`.
  2. Ban `process.env` outside `src/config/env.ts` and `next.config.ts`.
  3. Ban raw UI string literals in JSX (`react/jsx-no-literals`) inside `src/app/` and `src/components/`.
- **Registries & i18n:** `src/config/env.ts`, `routes.ts`, `nav.config.ts`, `permissionsRegistry.ts`, `settingsRegistry.ts`, `kpiRegistry.ts`, `src/styles/theme.css`, `messages/fr.json`, `messages/en.json`.
- **Database & Seed:** Complete `prisma/schema.prisma`, initial migration (`prisma migrate dev`), `prisma/grants-least-privilege.sql`, idempotent `prisma/seed.ts` (3 roles, 17 permissions, Teams A & B, Campaigns `CEE_B2B` / `ASSURANCE_DECENNALE` / `MEDICO_JOB`, fictional Users incl. Admin, Manager, Agents `1802`, `1803`, `1804`, 5 stages, 7 statuses, 6 dispositions, 6 next actions, fictional demo leads).
- **Phone Crypto & Logging:** `src/server/crypto/phone.ts` (`AES-256-GCM`, `HMAC-SHA256`, `libphonenumber-js`, `•• •• •• XX`), `src/server/logging/logger.ts` (Pino redaction), `src/server/audit/redact.ts`.
- **Verification:** `npm run lint`, `npm run typecheck`, `prisma migrate deploy`, `prisma db seed`, `vitest` unit & DB constraint tests (`activeLeadId` + `pendingLeadId` uniqueness), `/api/health`.

### Phase 2 — Auth.js v5, RBAC & Single-Chokepoint Isolation
- **Auth Layer:** `src/server/auth/auth.ts`, `auth.service.ts` (Argon2id + `failedLogins` lockout + audit events), `require-user.ts` (`getVerifiedUser`, `requirePageUser`, `requireApiUser` checking `isActive`, `lockedUntil`, `tokenVersion`, `sessionMaxAgeHours`), `src/server/http/api-guard.ts` (trusted Host/Origin + Content-Type defense), `src/proxy.ts`.
- **Cookie Security:** Support `https://` (`__Secure-` + `secure: true`) in HTTPS production/staging and clean `http://` staging support via `AUTH_URL` / explicit env check.
- **Chokepoint Repo & Shell UI:** `src/server/repositories/lead.repo.ts` (`buildLeadScopeWhere`, `LEAD_SAFE_SELECT`), `src/server/mappers/lead.mapper.ts`, `/login` page, `AppShell` with role-filtered nav and `FR`/`EN` locale switcher (`POST /api/locale`).
- **Verification:** Vitest auth/lockout/404-isolation/masking tests + live HTTP curl checks.

### Phase 3 — Screen 1: Agent Workbench (`/workbench`)
- **Backend (`workbench.repo.ts`, `workbench.service.ts`, `GET /api/workbench`, `POST /api/leads/[publicId]/qualify`):**
  - Priority queue: `OVERDUE_CALLBACK` → `TODAY_CALLBACK` → `UNWORKED` (`NEW`) → configurable `NO_ANSWER` retry cooldown (`workbench.retryNoAnswerCooldownHours`, default `4`), without artificial `take: 100` count distortion.
  - Strict `buildLeadScopeWhere(auth)` applied across queue, `pendingCallbacksCount`, and `getDailyStats`.
  - Atomic `qualifyLeadTransaction`: optimistic `version` check, outcome datetime validation, update `Lead`, append `LeadActivity`, close/reschedule `Callback`, create `Appointment` (`CONFIRMED`), write `AuditLog`.
  - **Loop-free `Save & Next`:** Pass `excludeLeadPublicId` in `NEXT` mode and prioritize actionable due/overdue callbacks & `NEW` leads over future-today callbacks so scheduling a callback for later today cleanly advances to the next eligible lead.
- **Frontend (`agent-workbench.tsx`):**
  - 3-column layout matching `HSB_BPO_01_Agent_Workbench.png`.
  - Show **both `contactName` and `contactRole`**, **pending callback badge**, **last contact**, full prospect timeline, 6 disposition buttons, next-action auto-suggest + datetime input, inline optional RDV note/type, `Save & Stay` / `Save & Next`, `useEffect`-hydrated `sessionStorage` draft recovery on failure, and `telephonyProvider` disabled `Appeler via Astra*` notice.
- **Verification:** Vitest suite covering queue ordering, same-day callback `Save & Next` advance, failed transaction preservation, version conflicts, cross-scope `404`, and daily unique-worked stats.

### Phase 4 — Screen 2: Leads Queue, Callbacks, Appointments & History
- **Leads Queue (`/leads`, `/leads/[publicId]`, `GET/POST /api/leads`, `POST /api/leads/reassign`, `POST /api/leads/[publicId]/notes`, `GET /api/leads/export`):**
  - Search + dynamic status tabs + Campaign / Agent / Next Action / **Callback Date** (`all`, `overdue`, `today`, `upcoming`, `none`, custom date) filters + Sorting + 25/page pagination.
  - Table shows **Latest Activity** column alongside Masked Phone, Status, Next Action/Callback deadline, and Owner.
  - Scoped Add Lead modal with email format validation + duplicate warning (redacting out-of-scope Team B matches).
  - Single & Bulk Reassignment preserving history and transferring pending callbacks atomically.
  - Slide-over detail drawer & `/leads/[publicId]` with standalone **Add Note** form, full paginated history, and appointment status list.
  - Masked CSV export (`EXPORT_MASKED`) with formula-injection sanitization; `403` for Agents.
- **Callbacks (`/callbacks`, `GET /api/callbacks`, `PATCH /api/callbacks/[publicId]`):**
  - Overdue / Today / Upcoming buckets sorted by `dueAt ASC`.
  - Direct actions: open in Workbench, mark `DONE`, reschedule `dueAt`, or `CANCELLED` (recording `LeadActivity` + `AuditLog`).
- **Appointments (`/appointments`, `GET /api/appointments`, `PATCH /api/appointments/[publicId]`):**
  - Role-scoped appointments list (`CONFIRMED`, `COMPLETED`, `CANCELLED`, `NO_SHOW`) with status transition actions, notes, and history preservation.
- **Activity History (`/history`, `GET /api/history`):**
  - Role-scoped activity log with search, disposition, campaign, and agent filters.
- **Verification:** Vitest suite covering callback-date filters, standalone notes, reassignment callback transfer, appointment status transitions, cross-team duplicate redaction, and masked CSV export.

### Phase 5 — Screen 5: Import & Distribution (`/imports`)
- **Upload & Parse (`POST /api/imports/upload`, `POST /api/imports/[batchPublicId]/preview`, `POST /api/imports/[batchPublicId]/commit`, `POST /api/imports/[batchPublicId]/revert`, `GET /api/imports`):**
  - Support both **CSV** (`papaparse`) and **Excel `.xlsx`/`.xls`** (`exceljs`).
  - Save raw source rows (`import_rows.rawData`), SHA-256 batch hash, and uploader ID.
  - Interactive header mapping + extra columns mapped into `leads.extra`.
  - E.164 phone normalization (`libphonenumber-js`), uncallable flagging (`MISSING`/`INVALID`), exact duplicates (`phoneHash` / `emailNormalized`), possible duplicates (company + city), row-level validation errors, and duplicate review (`SKIP` vs `IMPORT_ANYWAY`, never overwriting existing leads).
  - Assignment strategies: Safe Round-Robin across selected active agents, Manual single-agent assignment, or Campaign Pool (`UNASSIGNED`).
  - Safe batch rollback (`revert`) archiving untouched imported leads and closing their assignments while protecting already-worked leads.
- **Required Validation Test:** Automated test + seeded fixture importing **20 fictional leads** (with **4 known duplicates** and invalid/missing phone rows) across **2 campaigns** (`CEE_B2B`, `ASSURANCE_DECENNALE`) and **Agents `1802` & `1803`**, verifying counts, errors, distribution, history, and rollback.

### Phase 6 — Screen 3: Commercial Pipeline / Kanban (`/pipeline`)
- **UI & API (`/pipeline`, `GET /api/pipeline`, `PATCH /api/leads/[publicId]/stage`):**
  - 5 columns from `pipeline_stages` (`Nouveaux`, `En cours`, `Intéressés`, `RDV confirmés`, `Perdus / invalides`) backed by the exact same `leads` records.
  - Drag-and-drop + accessible keyboard/dropdown "Move to stage" menu.
  - Loss-reason modal when moving to `Perdus / invalides` (`REFUSED` / `INVALID`).
  - Transactional stage update preserving pending callback dates on active stages, checking `version`, and writing `LeadActivity` (`STATUS_CHANGE`) + `AuditLog`.
- **Verification:** Vitest integration tests confirming zero duplicate leads, synchronized counts between `/leads` and `/pipeline`, callback preservation, mandatory loss reason, and cross-scope `404`.

### Phase 7 — Screen 4: Manager Dashboard (`/dashboard`) & Admin Console (`/admin/*`)
- **Manager Dashboard (`/dashboard`, `GET /api/dashboard`):**
  - Strictly gated by `PERMISSIONS.DASHBOARD_VIEW_TEAM` (`404` for Agents).
  - Filters: Date range (`today`, `7d`, `month`, custom), Campaign, Agent.
  - Verified Base 2 KPIs (`kpiRegistry.ts`): Assigned Leads, Unique Leads Worked (`COUNT(DISTINCT leadId)`), Reached Contacts, Appointments, Callbacks Due Today, Overdue Callbacks, Conversion Ratios with explicit denominators and zero-denominator safety, and honest `Call Attempts (PBX) = Non disponible` until Phase 8.
  - 7-day qualification bar chart, Priority Alerts panel (`overdueCallbacks`, unopened `NEW` leads, today's appointments, `>= 3` days stale leads, missing next action), and Agent Performance table.
- **Admin Console:**
  - `/admin/users` (users, roles, teams, `agentCode`, `isActive` + `tokenVersion` revocation, unlock/reset password).
  - `/admin/campaigns` (CRUD campaigns, team bindings, optional `fieldSchema`).
  - `/admin/settings` (Zod-validated runtime `system_settings`).
  - `/admin/audit-logs` (read-only redacted audit viewer).
- **Verification:** Vitest KPI accuracy tests proving multiple activities on 1 lead never inflate `uniqueLeadsWorked`, zero denominators never produce `NaN`, and Agent access to `/dashboard` / `/admin/*` returns `404`/`403`.

### Phase 8 — Astra Telephony Broker Integration *(Client Approval Gate)*
- Implemented **only after explicit client sign-off** on `04_ASTRA_TELEPHONY_FEASIBILITY_AND_BROKER.md`.
- Add `users.sipExtension` + `call_sessions` migration, `POST /api/leads/[publicId]/call`, `GET /api/calls/[correlationId]`, `POST /api/webhooks/telephony`, activate `Appeler via Astra`, test Zoiper `ConnectedLine` masking in staging, and unlock real `Call Attempts` KPI only for verified sessions.

### Phase 9 — QA Hardening, E2E Acceptance Suite (A–I) & Handover
- Full `@playwright/test` E2E suite verifying Acceptance Rules **A through H** end-to-end across Agent `1802`, Agent `1803`, Manager, and Admin.
- Full `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`, and security grep audit (confirming zero raw phone leaks in DOM/network/logs/exports).
- Clean GitHub repository setup, `DEPLOYMENT.md`, `ROLLBACK.md`, and live demo walkthrough script for recording.
