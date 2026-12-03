# HSB BPO Core — Master Acceptance & Build Verification Checklist

Derived directly from the Master Development Prompt (§13–§14) and [HSB_BPO_5_Screens_Developer_Brief_EN.pdf](file:///c:/wamp64/www/NextJs/HSB_BPO_CORE/Docs/HSB_BPO_5_Screens_Developer_Brief_EN.pdf) (Page 7 Validation Rules A–I).

---

## Mandatory Client Acceptance Criteria (Rules A–I)

| Rule | Acceptance Requirement | Verification Method | Status |
| :--- | :--- | :--- | :---: |
| **A. Isolation** | Base 2 has its own Next.js codebase, MySQL 8 database (`hsb_bpo_core`), Auth.js authentication, audit logs, backups, and deployment. Base 1 (`C:\wamp64\www\ci3\perfex-crm`, `perfex_test`, FreePBX/SIP) stays 100% unchanged. | Code/env check + `git status` clean in Base 1 | PENDING |
| **B. Safe Astra Link** | Actual Base 1 integration method documented (`04_ASTRA_TELEPHONY_FEASIBILITY_AND_BROKER.md`). No direct PBX/AMI access from Base 2. Disabled (`provider = "none"`) unless explicitly approved for staging PoC. | Docs review + `telephony.provider` check | DOC READY |
| **C. Masking** | Agents never receive raw phone numbers in SSR HTML, JSON APIs, browser logs, server logs, error messages, or CSV exports. Calling uses authorized server-side broker (only when Phase 8 approved). | Vitest + Playwright network/DOM/log inspection | PENDING |
| **D. 20 Sample Leads** | Import 20 fictional leads (`.csv` / `.xlsx`) across 2 campaigns and Agents `1802` & `1803`, including 4 intentional duplicates + invalid/missing phones. Display counts, errors, preview, assignment, history, and reversible rollback without overwriting existing leads. | Vitest + Playwright import acceptance scenario | PENDING |
| **E. Assignment** | Agents `1802` and `1803` each see strictly their assigned leads (`404` on cross-scope access). Manager reassigns preserving full history and transferring pending callbacks. Zero simultaneous active ownership (`lead_assignments.active_lead_id` UNIQUE). | Vitest DB constraint + isolation + Playwright | PENDING |
| **F. One-Click Workflow** | Agent opens assigned lead in Workbench → selects outcome (`No Answer`, `Interested`, `Not Interested`, `Callback`, `Appointment`, `Wrong Number`) → enters note & callback/appointment datetime → clicks `Save & Stay` or `Save & Next` without leaving screen. Failed save preserves all entered input; `Save & Next` never loops on a newly scheduled same-day callback. | Vitest + Playwright failed-save & Save & Next tests | PENDING |
| **G. Callback Integrity** | Callbacks sort by due date (`overdue → today → upcoming`), persist in UTC across page refresh and logout/login, support completion/reschedule, track appointments (`CONFIRMED`, `COMPLETED`, `CANCELLED`, `NO_SHOW`), and surface missed/overdue items to Managers. | Vitest + Playwright reload & re-login test | PENDING |
| **H. Metric Integrity** | Dashboard KPIs match exact underlying Base 2 DB records (`lead_activities`, `callbacks`, `appointments`). Multiple actions on 1 lead never inflate `uniqueLeadsWorked`. Explicit denominators & zero-denominator safety. Real PBX call stats show `Non disponible` until Phase 8 verified linkage. | Vitest KPI test + UI inspection | PENDING |
| **I. Delivery** | Client-owned GitHub repo, working staging demo, `DEPLOYMENT.md`, `ROLLBACK.md`, automated test report (`lint`, `typecheck`, `vitest`, `playwright`, `next build`), and 3–5 min acceptance demo recording script. | Build/test run + handover checklist | PENDING |

---

## Automated Quality Gate (Must Pass After Every Phase)

- `npm run lint` (zero errors, including Prisma/env/JSX-literal architectural rules)
- `npm run typecheck` (`tsc --noEmit`, TypeScript strict mode)
- `npx prisma validate` & `npx prisma migrate status`
- `npm run test` (Vitest unit + MySQL integration tests)
- `npm run test:e2e` (Playwright E2E acceptance suite in Phase 9)
- `npm run build` (`next build` production bundle)
