# HSB BPO Core — Checkpoint & Resumption Log (Client Demo Hold)

**Checkpoint Date:** 2026-12-03  
**Repository:** `https://github.com/AliBaltistani/HSB_BPO_CORE.git` (`main`)  
**Workspace:** `c:\wamp64\www\NextJs\HSB_BPO_CORE`  
**Base 1 Status:** `C:\wamp64\www\ci3\perfex-crm` — untouched (`git status --short` clean).

---

## 1. Phase Progress Snapshot

| Phase | Scope | Status | Git Commit / Reference |
| --- | --- | --- | --- |
| **Phase 1** | Foundation, Prisma MySQL 8 schema, AES-256-GCM/HMAC-SHA256 phone protection, audit redaction, FR/EN `next-intl` registries | Completed | Included in early commits through `1894c90` |
| **Phase 2** | Single `/login` entry point, role-prefixed `/admin/*`, `/manager/*`, `/agent/*` routing, Auth.js v5 + Argon2id lockout, single-chokepoint `buildLeadScopeWhere` isolation | Completed | `1894c90` |
| **Phase 3** | **Screen 1 — Agent Workbench (`/[role]/workbench`)**: 4-tier priority queue, 4h `NO_ANSWER` cooldown, 6 outcomes, atomic `Save & Stay` / loop-free `Save & Next`, `sessionStorage` draft recovery, daily KPIs, safe `none` telephony card | Completed | `36df0fd` |
| **Phase 4** | **Screen 2 — Leads Queue (`/[role]/leads`, `/[role]/leads/[publicId]`), Callbacks (`/[role]/callbacks`), Appointments (`/[role]/appointments`), History (`/[role]/history`)** + InnoDB/FK database migration + formula-safe masked CSV export | Completed | `1a029f8` |
| **Phase 5** | **Screen 5 — Import & Distribution (`/[role]/imports`, `/[role]/imports/[id]`)**: CSV (`papaparse`) & Excel (`.xlsx` via `exceljs`) upload, column mapping, `MISSING`/`INVALID` uncallable flagging, exact/possible duplicate review with cross-team redaction, Round-Robin / manual / pool assignment, `leads.extra` storage, protected batch archival rollback, 20-lead demo fixture | Completed | `67e6150` |
| **UI & Role Alignment** | Exact client PNG `HSB_BPO_01..05` horizontal role navbar + visual tokens, role-strict campaign/queue scoping, daily-queue due/overdue callback count alignment, EN/FR i18n cleanup | Completed | `be5c3e8` |
| **Admin & Lead CRUD** | **Complete Campaign/Team/User Admin Hub (`/[role]/campaigns`, `/[role]/users` consolidated under single `Administration` Admin menu)** + **Full Lead CRUD (`PATCH` Edit/Campaign Move + `DELETE`/`bulk-archive` Soft-Archive)** + **Server & UI `CampaignTeam` + `AGENT`-only assignment integrity + orphan assignment guard** | Completed | Current commit |
| **Phase 6** | **Screen 3 — Commercial Pipeline / Kanban (`/[role]/pipeline`)** | **Skipped for now** (per user instruction on 2026-12-03) | Placeholder route preserved; can be implemented anytime without rework since `leads.stageId` & `pipeline_stages` are already populated by Workbench/Leads |
| **Phase 7** | **Screen 4 — Manager Dashboard (`/[role]/dashboard`) & Settings/Audit Logs (`/admin/settings`, `/admin/audit-logs`)** | **Next to implement after client approval** | Plan in `05_STEP_BY_STEP_IMPLEMENTATION_PLAN.md` §Phase 7 |
| **Phase 8** | Astra Telephony Broker Integration *(awaiting client sign-off on `04_ASTRA_TELEPHONY_FEASIBILITY_AND_BROKER.md`)* | Pending client approval | `telephony.provider` remains `"none"` |
| **Phase 9** | Playwright E2E acceptance suite (Rules A–I), security audit, `DEPLOYMENT.md` / `ROLLBACK.md` & final handover | Pending | — |

---

## 2. Database & Environment Notes (Critical for Resumption)

- **Databases:**
  - App DB: `hsb_bpo_core_app` (`DATABASE_URL` in `.env`, port `3306`)
  - Test DB: `hsb_bpo_core_app_test` (`TEST_DATABASE_URL` in `.env`, port `3306`, used by `vitest.config.ts`)
  - Base 1 (`perfex_test`) is never referenced by runtime or test code.
- **Storage Engine & Constraints:**
  - WAMP MySQL 8.3 defaults to `MyISAM`. Migration `20261203150500_innodb_engine_and_foreign_keys` explicitly converted all 23 tables to `ENGINE=InnoDB` and attached all 45 Prisma Foreign Keys so `$transaction` rollbacks and `ON DELETE CASCADE` work cleanly. Verified by `tests/db-invariants.test.ts`.
- **Applied Migrations (5 total in `prisma/migrations/`):**
  1. `20261203084315_init`
  2. `20261203090000_phase2_auth_and_lead_concurrency`
  3. `20261203100000_phase3_disposition_kpi_flags`
  4. `20261203150500_innodb_engine_and_foreign_keys`
  5. `20261203152500_phase5_import_archive_and_match_type` (`DuplicateMatchType.COMPANY_CITY`, `Lead.isArchived`, `Lead.archivedAt`)
- **Single-Chokepoint Archival Rule:**
  - `buildLeadScopeWhere` in `src/server/repositories/lead.repo.ts` enforces `{ isArchived: false }` across `ALL`, `TEAM`, and `OWN` scopes, so reverted import batches are excluded cleanly from every operational module.

---

## 3. Demo Environment & Accounts (Port `3005`)

- **Local URL:** `http://localhost:3005` (`APP_BASE_URL` & `AUTH_URL` set to `http://localhost:3005` in `.env` since host port `3000` is occupied).
- **Single Login Route:** `http://localhost:3005/login`
- **Seeded Accounts (password `ChangeMe!Bpo2026`):**
  - **Admin:** `admin@hsb-bpo.test` → `/admin/dashboard`
  - **Manager (Team A):** `manager@hsb-bpo.test` → `/manager/dashboard`
  - **Agent 1802 (Team A):** `agent1802@hsb-bpo.test` → `/agent/workbench`
  - **Agent 1803 (Team A):** `agent1803@hsb-bpo.test` → `/agent/workbench`
  - **Agent 1804 (Team B):** `agent1804@hsb-bpo.test` → `/agent/workbench`
- **CSV Demo Upload Fixture:** `prisma/fixtures/demo_import_20_leads.csv` (20 rows: 12 valid across `CEE_B2B` & `ASSURANCE_DECENNALE`, 2 uncallable, 2 invalid, 4 duplicates including redacted Team B phone match).
- **Note for Client Demo:** Screens implemented end-to-end so far:
  - `/login` + Role Shell & Locale switcher (`FR` / `EN`)
  - `/[role]/workbench` (Screen 1)
  - `/[role]/leads`, `/[role]/leads/[publicId]` (with Edit/Campaign Move & Soft-Archive), `/[role]/callbacks`, `/[role]/appointments`, `/[role]/history` (Screen 2)
  - `/[role]/imports`, `/[role]/imports/[id]` (Screen 5)
  - `/admin/campaigns` & `/admin/users` (consolidated under Admin's single `Administration` menu for Campaign->Team assignment, Teams & Managers, Users/Agents & session revocation)
  - Remaining placeholder pages awaiting Phase 7 client approval (and Phase 6 if un-skipped): `/pipeline`, `/dashboard`, `/settings`, `/audit-logs`.

---

## 4. Verification State at Hold

- `npm run lint` — Passed (`0` errors)
- `npm run typecheck` — Passed (`0` errors)
- `npm run test` — Passed (`9/9` files, `31/31` tests on `hsb_bpo_core_app_test`)
- `npm run build` — Passed (Next.js `16.1.6` Turbopack production build)
- Live HTTP multi-role verification (`agent1802`, `agent1803`, `manager`, `admin`) against `http://localhost:3005` — Passed (`200` scoped views + Admin `/admin/campaigns` & `/admin/users`, `403`/`404` guards for Manager & Agent on `/api/admin/*`, `/[role]/campaigns`, export & imports).

---

## 5. Exact Next Steps When Resuming After Client Approval

1. Confirm whether the client approves current UX/flows (and whether Kanban Phase 6 stays deferred or moves ahead of Dashboard).
2. Implement **Phase 7** remaining modules (`/[role]/dashboard` + `/admin/settings`, `/admin/audit-logs`) following `05_STEP_BY_STEP_IMPLEMENTATION_PLAN.md` §Phase 7, keeping `kpiRegistry.ts` metrics strictly derived from Base 2 records (`COUNT(DISTINCT leadId)` for worked leads, zero-denominator safe ratios, and `Non disponible` for PBX calls until Phase 8).
3. Proceed to **Phase 8** (Astra Telephony Broker Integration) once client signs off on `04_ASTRA_TELEPHONY_FEASIBILITY_AND_BROKER.md`, then **Phase 9** QA hardening & Playwright E2E handover.
