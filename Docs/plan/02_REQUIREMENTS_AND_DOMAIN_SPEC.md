# HSB BPO Core — Technical & Logical Product Specification

> **Synthesized From:** Master Development Prompt, [HSB_BPO_5_Screens_Developer_Brief_EN.pdf](file:///c:/wamp64/www/NextJs/HSB_BPO_CORE/Docs/HSB_BPO_5_Screens_Developer_Brief_EN.pdf), Client Mockups (`Docs/HSB_BPO_5_Screens_PNG/HSB_BPO_01..05.png`), Client Spec DOCX, and Base 1 Operational Domain (`C:\wamp64\www\ci3\perfex-crm\modules\call_center_pro`).

---

## 1. Core Architectural & Zero-Hardcode Principles

1. **Independent Base 2:** Own Next.js (App Router) codebase, MySQL 8 DB (`hsb_bpo_core`), Auth.js authentication, RBAC, lead/campaign management, audit logging, and backups. Base 1 stays 100% untouched.
2. **Configuration Over Hardcoding:**
   - **Call Outcomes (`dispositions` table):** `NO_ANSWER`, `CALLBACK`, `INTERESTED`, `APPOINTMENT`, `NOT_INTERESTED`, `WRONG_NUMBER` — configurable labels, datetime requirements, KPI flags (`countsAsWorked`, `countsAsReached`), and resulting status.
   - **Lead Statuses & Queue Tabs (`lead_statuses` table):** `NEW`, `CALLBACK`, `NO_ANSWER`, `INTERESTED`, `APPOINTMENT_SET`, `REFUSED`, `INVALID` — mapped to `tabGroup` and `pipelineStageId`.
   - **Pipeline Columns (`pipeline_stages` table):** 5 synchronized columns (`NEW_STAGE`, `IN_PROGRESS_STAGE`, `INTERESTED_STAGE`, `APPOINTMENT_STAGE`, `LOST_INVALID_STAGE`) using the **exact same `leads` rows** (zero duplicate lead records).
   - **Next Actions (`next_action_types` table):** `FIRST_CALL`, `PHONE_CALLBACK`, `SEND_DOCUMENT`, `APPOINTMENT_MEETING`, `RETRY_CALL`, `NONE`.
   - **Campaign-Specific Vertical Fields (`campaigns.fieldSchema` + `leads.extra` JSON):** Supports `CEE Hydraulique / B2B` (zone, project/housing/surface), `Assurance décennale` (trade/sector, contract expiry), `GLI / Agences`, `Médico-Job`, `INPI`, `Accounting`, and future campaigns without altering core SQL tables.
   - **Runtime Thresholds (`system_settings` table + Zod registry):** Locale (`fr` default, `en` switcher), display timezone (`Europe/Paris`, DB always UTC), page size (`25`), stale days (`3`), default phone region (`FR`), masked visible digits (`2`), lockout limits, import limits, telephony provider (`none`).
   - **UI Copy (`messages/fr.json`, `messages/en.json` via `next-intl`):** Zero raw English/French copy hardcoded inside JSX components (enforced via ESLint).

---

## 2. Visual System & Layout Fidelity (Matching `HSB_BPO_01..05.png`)

- **Palette (`src/styles/theme.css`):**
  - Canvas `#F8F9FB`, Surface `#FFFFFF`, Subtle `#F3F4F6`, Border `#E5E7EB`.
  - Primary Brand Burgundy `#7A1C33` (hover `#641528`, soft `#FDF2F4`, border `#F3D0D8`) matching the HSB BPO Core mockups.
  - Semantic status badges: Warning (Amber — `À rappeler` / `En cours`), Success (Emerald — `Masqué` / `Intéressé`), Info (Blue — `RDV fixé` / `RDV confirmés`), Danger (Red — `Sans réponse` / `Refus` / `Faux numéro` / `En retard`), Neutral (Slate — `Nouveau`).
- **Header & Navigation:**
  - Brand lockup: **HSB BPO Core** (`ESPACE COMMERCIAL`), role-filtered top nav pill buttons (`Tableau de bord`, `Poste agent`, `Prospects` / `Mes prospects`, `Mes rappels`, `Historique`, `Pipeline`, `Import & répartition`, plus Admin dropdown for `ADMIN`), environment notice badge (from settings), active user/role indicator, initials avatar, `FR`/`EN` toggle, sign-out button.
  - Desktop-first 1440px max container with clean responsive wrapping / horizontal scroll on smaller viewports.

---

## 3. Screen-by-Screen Technical & Logical Design

### Screen 1 — Agent Workbench (`/workbench`) — PRIORITY P0
Matches `HSB_BPO_01_Agent_Workbench.png`:
- **3-Column Single-Page Layout (Zero Modals Required for Normal Calling):**
  - **Left Column (`Prospect à traiter` + `Historique du prospect`):**
    - Counter badge (`Lead X / N`), Company name, Campaign & Zone/Sector badges.
    - Full details: Contact name **and** Contact role (both shown, never one hiding the other), Masked phone (`•• •• •• 42` + `Masqué` badge, or `Injoignable / Numéro manquant` if `MISSING`/`INVALID`), Email, City/Postal code, Source, Assigned Owner (`Agent 1802`), Current Status, **Next Scheduled Callback date/time** (if pending), and Last Contact summary.
    - Chronological Prospect History timeline (notes, outcomes, assignments, imports, stage changes).
  - **Center Column (`Appel & qualification`):**
    - **Astra VoIP Card:** Displays current telephony mode. When `telephony.provider === "none"`, `Appeler via Astra*` stays disabled with clear notice: *"Bouton d'intégration cible, à activer uniquement après validation d'une interface sécurisée d'Astra. Aucun changement PBX."*
    - **6 One-Click Outcomes:** `Sans réponse`, `À rappeler`, `Intéressé`, `RDV confirmé`, `Refus`, `Faux numéro`.
    - **Next Action & Date/Time:** Auto-suggests logical next action on outcome click (overridable). Selecting `À rappeler` or `RDV confirmé` **mandates** a valid date & time (client + server validated).
    - **Optional RDV Context (if `APPOINTMENT`):** Optional inline expandable fields for team/type stored on `appointments` + `lead_activities` without blocking 1-click flow with mandatory popups.
    - **Notes Textarea:** Preserved in React state + `sessionStorage` draft keyed by `(userPublicId, leadPublicId)` and hydrated safely in `useEffect` (zero SSR hydration mismatch).
    - **Actions:** `Enregistrer` (**Save & Stay**) and `✓ Enregistrer & prospect suivant →` (**Save & Next**).
  - **Right Column (`Ma file du jour` + `Mes résultats aujourd'hui`):**
    - Counters: `À traiter` (queue total, NOT capped at 100) and `Rappels` (pending callbacks count).
    - Priority Queue List (clickable to jump/inspect with unsaved-draft confirmation):
      1. **Tier 1 (`OVERDUE_CALLBACK`):** Pending callbacks with `dueAt < now`, oldest first.
      2. **Tier 2 (`TODAY_CALLBACK`):** Pending callbacks due today (`now <= dueAt <= endOfToday`), earliest first.
      3. **Tier 3 (`UNWORKED`):** Assigned leads in status `NEW` without pending callback, oldest `createdAt` first.
      4. **Tier 4 (`NO_ANSWER` Retry — configurable via `workbench.retryNoAnswerCooldownHours`, default `4h`):** Assigned `NO_ANSWER` leads whose `lastActivityAt` is older than cooldown, ensuring unanswered leads do not get permanently forgotten while never displacing Tiers 1–3.
    - **Daily Results Card:** Unique leads worked today, Reached contacts today, Appointments created today, Overdue callbacks count (all strictly scoped and calculated from Base 2 DB records).

#### Critical Transaction & `Save & Next` Logic
- All saves execute inside a **single Prisma transaction** with optimistic concurrency check (`version`):
  1. Validate payload (Zod + outcome datetime rules).
  2. Update `Lead` (`statusId`, `nextActionTypeId`, `nextActionAt`, `lastActivityAt`, `version + 1`).
  3. Insert append-only `LeadActivity` (`CALL_OUTCOME`).
  4. Close any prior `PENDING` callback (`RESCHEDULED` if new callback, else `DONE`, clearing `pendingLeadId = null`).
  5. If `CALLBACK`, create new `Callback` (`PENDING`, `pendingLeadId = lead.id`, `dueAt` UTC).
  6. If `APPOINTMENT`, create `Appointment` (`CONFIRMED` because outcome is *RDV confirmé*, or `SCHEDULED` — standardized to `CONFIRMED` on creation, editable later via Appointment controls).
  7. Write `AuditLog` (redacted).
- **Save & Next Advancement Rule (Bug-Free):**
  - Only advance **after** the HTTP mutation returns `200 OK`.
  - On failure (validation error, network failure, `409 VERSION_CONFLICT`), keep the agent on the exact same lead with all inputs/notes/draft intact and display clear actionable feedback.
  - On success in `NEXT` mode, pass `excludeLeadPublicId = savedLeadPublicId` AND prioritize due/overdue callbacks (`dueAt <= now + lookahead`) and `NEW` leads before future-today callbacks (`dueAt > now`) when selecting the next auto-loaded lead—**preventing the loop where scheduling a callback for later today immediately reloads the same lead**.

---

### Screen 2 — Leads Queue (`/leads`, `/leads/[publicId]`) + Callbacks (`/callbacks`), Appointments (`/appointments`) & History (`/history`)
Matches `HSB_BPO_02_Leads_Queue.png`:
- **Leads Queue (`/leads`):**
  - Search input (`company`, `contactName`, `city`, `email`).
  - Status tabs with live scoped counts (`Tous`, `Nouveaux`, `À rappeler`, `Sans réponse`, `Intéressés`, `RDV`, `Refus / invalides`).
  - Filters: **Campaign**, **Agent** (Manager/Admin; includes `Non affecté`), **Next Action**, **Callback Date** (`Tous`, `En retard`, `Aujourd'hui`, `À venir`, `Sans date`, or custom date range), **Sort** (`Prochaine action`, `Dernière activité`, `Plus récents`, `Entreprise A–Z`).
  - Table Columns: Checkbox (for authorized assigners), Prospect/Activity (`company` + city/sector), Campaign, Contact (`•• •• •• XX` masked + `Masqué` / `Injoignable`), Status badge, Next Action & Callback deadline (with overdue/today highlight), **Latest Activity** (last disposition/event + timestamp), Assigned Agent, Actions (`Voir →` drawer + quick Workbench icon).
  - Pagination (`25` default from `system_settings`).
  - **Add Lead Modal** (Manager/Admin): Validates required fields + email format, normalizes phone, checks duplicates (redacting out-of-scope match details), allows intentional override with explicit confirmation.
  - **Single & Bulk Reassignment** (Manager/Admin): Closes open `LeadAssignment` (`activeLeadId = null`, `endedAt = now`), creates new active `LeadAssignment`, updates `leads.currentOwnerId`, transfers any `PENDING` callback `assigneeId` to the new agent, records `LeadActivity` (`ASSIGNMENT`) + `AuditLog`. **Strictly one active owner at all times.**
  - **Slide-Over Detail Drawer & `/leads/[publicId]`:** Complete lead profile, masked phone, standalone **"Add Note"** form (`LeadActivity` type `NOTE`), full paginated activity timeline (including assignment history and stage moves), appointment list + status controls, and manager reassignment panel.
  - **Masked CSV Export** (Manager/Admin only, `EXPORT_MASKED`): Formula-injection sanitized, masked phone only, audit logged. Agents get `403`.
- **Callbacks Queue (`/callbacks`):**
  - Buckets: `All`, `Overdue`, `Today`, `Upcoming` sorted strictly by `dueAt ASC`.
  - Persists in UTC across browser refresh and logout/login.
  - Direct actions: `Traiter dans Poste agent` + quick **`Marquer terminé`** / **`Replanifier`** / **`Annuler`** controls (recording activity + audit log) + Manager visibility into all missed/overdue team callbacks.
- **Appointments View (`/appointments` or integrated tab/route):**
  - Lists upcoming/past RDVs scoped by role (`AGENT`: own; `MANAGER`: team campaigns; `ADMIN`: all).
  - Status updates (`CONFIRMED` → `COMPLETED` | `CANCELLED` | `NO_SHOW`) with note + `LeadActivity` (`APPOINTMENT`) + `AuditLog`, preserving full appointment history.
- **Activity History (`/history`):**
  - Searchable, filterable chronological activity feed scoped strictly by role (Agent sees only own activities on currently assigned leads; Manager sees team campaign activities; Admin sees all).

---

### Screen 3 — Commercial Pipeline / Kanban (`/pipeline`)
Matches `HSB_BPO_03_Pipeline.png`:
- **Single Source of Truth:** Queries the exact same `leads` records as `/leads` (no duplicate tables or cards).
- **5 Default Columns (Driven by `pipeline_stages` table):** `Nouveaux`, `En cours`, `Intéressés`, `RDV confirmés`, `Perdus / invalides` with real scoped column counts.
- **Filters & Actions:** Campaign filter, Agent filter (Manager/Admin), `+ Créer un prospect` button (reusing the same creation modal).
- **Cards Display:** Company, Campaign, City/Postal Code, Owner (`1802`), Next Action / Callback/RDV date (`Rappel · demain 10:30`, `RDV · 02/12 à 15:00`), Masked phone indicator.
- **Stage Transition Rules (`PATCH /api/leads/:publicId/stage`):**
  - Supports **HTML5/pointer drag-and-drop** AND **accessible keyboard/menu "Move to stage"** action on each card.
  - Transactional update: maps target column → `dropStatusId` (or lets user choose `REFUSED` vs `INVALID` + **mandatory loss reason** when dropping into `Perdus / invalides` where `requiresReason = true`).
  - **Preserves existing pending callback dates** when moving between non-terminal columns (`Rappels = dates conservées`); cancels pending callbacks only if explicitly moving to `LOST_INVALID_STAGE` (with reason logged).
  - Creates `LeadActivity` (`STATUS_CHANGE`) + `AuditLog` (`LEAD_STAGE_CHANGED`) with optimistic `version` check.

---

### Screen 4 — Manager Dashboard (`/dashboard`)
Matches `HSB_BPO_04_Manager_Dashboard.png` & DOCX §11 KPI contract:
- **Access Guard:** Strictly requires `PERMISSIONS.DASHBOARD_VIEW_TEAM` (`ADMIN` / `MANAGER` — Agents receive `404` and redirect to `/workbench` on login).
- **Filters:** Date range (`Aujourd'hui`, `7 jours`, `Ce mois`, `Plage personnalisée`), Campaign, Agent (scoped to Manager's team).
- **KPIs (100% Derived from Base 2 Records, Zero Fabrication):**
  1. `Assigned Leads` (active leads currently owned by scoped agents/campaign).
  2. `Unique Leads Worked` (`COUNT(DISTINCT lead_id)` in `lead_activities` where `disposition.countsAsWorked = true` in period — multiple activities on one lead never inflate this).
  3. `Reached Contacts` (`COUNT(DISTINCT lead_id)` where `disposition.countsAsReached = true`).
  4. `Appointments` (`COUNT` of `appointments` created in period, plus status breakdown).
  5. `Callbacks Due Today` & `Overdue Callbacks` (`PENDING` callbacks in scope).
  6. `Conversion Rates`: `Appointments / Reached Contacts` and `Appointments / Unique Leads Worked` with explicit numerators/denominators and safe `—` / `0%` handling when denominator = `0`.
  7. `Call Attempts (PBX)`: Explicitly displays **"Non disponible (intégration Astra non activée)"** until Phase 8 verified telephony logs exist.
- **7-Day Qualification Chart:** Clean lightweight SVG/CSS bar chart showing `Leads travaillés / jour` over the last 7 days with the explicit Base 2 source disclaimer banner from `HSB_BPO_04_Manager_Dashboard.png`.
- **Priority Alerts (`À traiter en priorité`) + Data Quality:**
  - Overdue callbacks (`Urgent`), Unopened `NEW` leads (`À affecter`), Today's appointments (`RDV`), Stale leads with no action for `>= lead.staleNoActionDays` (`3` days, `À revoir`), and Leads without next action (`Qualité des données`).
- **Performance by Agent Table:** Per-agent / campaign breakdown (`Leads traités`, `Contacts qualifiés`, `RDV`, `Rappels à faire`, `Taux contacts / leads`), including agents with `0` activities so idle queues are visible.

---

### Screen 5 — Import & Distribution (`/imports`)
Matches `HSB_BPO_05_Import_Distribution.png` & Validation Rule D:
- **4-Step Guided Wizard (`1 · Déposer le fichier → 2 · Correspondance des colonnes → 3 · Vérifier les doublons → 4 · Affecter & confirmer`):**
  1. **Upload:** Accepts **`.csv`** (`papaparse`) and **`.xlsx` / `.xls`** (`exceljs` or `xlsx` — server-side parsed & validated against `import.maxFileSizeMb` & `import.maxRowsPerBatch`). Computes file `sha256`. Preserves every raw source row in `import_rows.rawData`.
  2. **Column Mapping:** Auto-detects French/English headers (`Société`, `Nom entreprise`, `Contact`, `Téléphone`, `Numéro professionnel`, `E-mail`, `Ville`, `Code postal`, `Secteur`, `Source`, etc.) and lets manager adjust mapping; unmapped columns stored safely in `leads.extra`.
  3. **Validation, Normalization & Duplicate Isolation:**
     - Normalizes phone (`libphonenumber-js`, default region `FR`) → computes `phoneHash` (`HMAC-SHA256`), encrypts (`AES-256-GCM`), extracts `phoneLast2`. Empty/invalid phones are marked `UNCALLABLE` (`MISSING` / `INVALID`) without faking data.
     - Detects **Exact Duplicates** (`phoneHash` or `emailNormalized` match against active leads or earlier rows in the same file) and **Possible Duplicates** (normalized company + city match).
     - Isolates duplicates & invalid rows before insertion—**never silently overwrites existing leads**.
     - Shows summary counts (`Valides`, `Doublons`, `Invalides`), row-level error explanations, and duplicate review decisions (`SKIP` default vs `IMPORT_ANYWAY`, with cross-team matches redacted if out of Manager scope).
  4. **Campaign & Distribution Strategy:**
     - Choose target Campaign (or default from file if authorized), Team, and Assignment strategy:
       - **Safe Round-Robin** across selected active agents in the campaign/team (only agents `isActive = true`).
       - **Manual / Single Agent** assignment.
       - **Campaign Pool (Unassigned)**.
     - Enforces **one active owner per lead** (`lead_assignments.activeLeadId`).
- **Import History & Safe Reversal (`/imports` + `/imports/[batchPublicId]`):**
  - Lists all batches (filename, date, uploader, campaign, submitted/valid/duplicate/invalid/added counts, status `COMMITTED` / `REVERTED`).
  - **Safe Batch Rollback (`POST /api/imports/:batchPublicId/revert`):** Allowed when `IMPORT_REVERT` authorized and batch-created leads have not been modified/worked beyond initial import (or explicitly archives untouched imported leads, closes open `lead_assignments` created by that batch, marks batch `REVERTED`, and writes `AuditLog`). Worked leads are protected from accidental wipe and flagged cleanly.

---

### Admin Management Screens (`/admin/users`, `/admin/campaigns`, `/admin/settings`, `/admin/audit-logs`)
Restricted strictly to `ADMIN` (`admin:users_roles`, `campaign:manage`, `admin:settings`, `admin:audit_logs`):
- **Users & Teams:** Create/edit users, assign roles (`ADMIN`, `MANAGER`, `AGENT`), assign team memberships, set `agentCode`, toggle `isActive` (incrementing `tokenVersion` on deactivation/role change to revoke sessions immediately), unlock locked accounts, reset passwords.
- **Campaigns:** Create/edit/archive campaigns, bind teams (`campaign_teams`), configure optional `fieldSchema`.
- **Settings:** View & update Zod-validated `system_settings` keys (locale, timezone, phone region, masked digits, stale days, round-robin mode, lockout limits).
- **Audit Logs:** Paginated, filterable read-only viewer of `audit_logs` (already redacted).
