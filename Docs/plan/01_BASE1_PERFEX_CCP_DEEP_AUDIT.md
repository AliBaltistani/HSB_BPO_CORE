# Base 1 Deep Investigation — Perfex CRM & Call Center Pro (`C:\wamp64\www\ci3\perfex-crm`)

> **Audit Mode:** Strictly read-only inspection. Zero files, database rows, or settings in Base 1 were modified.  
> **Golden Architecture Rule:** Base 1 (`Perfex CRM`, `Astra VoIP`, `Call Center Pro`, `FreePBX/Asterisk`, `SIP`, `perfex_test`) MUST remain **100% untouched**. HSB BPO Core (**Base 2**) is built as an independent Next.js + MySQL 8 application.

---

## 1. Base 1 Environment & Codebase Topology

Inspected at `C:\wamp64\www\ci3\perfex-crm`:

- **CRM Core:** Perfex CRM v3.1.6 (CodeIgniter 3.x), PHP 8.3.6 on WAMP (`wampapache64` + `wampmysqld64`).
- **Configuration ([application/config/app-config.php](file:///C:/wamp64/www/ci3/perfex-crm/application/config/app-config.php), [application/config/config.php](file:///C:/wamp64/www/ci3/perfex-crm/application/config/config.php)):**
  - `APP_BASE_URL`: `http://localhost/ci3/perfex-crm/`
  - `APP_DB_NAME`: `perfex_test` (table prefix `tbl`)
  - `APP_CSRF_PROTECTION`: `true`
  - Custom Perfex overrides (`application/helpers/my_functions_helper.php`, `application/config/my_*.php`): **none present**.
- **Active Modules (`modules/`):** `backup`, `call_center_pro`, `exports`, `goals`, `menu_setup`, `surveys`, `theme_style`.
- **Call Center Pro Module (`modules/call_center_pro/`, v3.4.2, 47 files):**
  - Matches `Docs/PerfexCRM_module/call_center_pro_v3_4_2/` except a 2-line `activity_log` bugfix in `controllers/Call_center_pro.php`.
  - Git history confirms recent hotfixes around phone hiding (`ee03395`), duplicate call recording (`d30bed7`, `9874354`), and error fixes (`9cf9ad0`).

---

## 2. Base 1 Data Model (`tbl*` + `tblccp_*`)

From [install.php](file:///C:/wamp64/www/ci3/perfex-crm/modules/call_center_pro/install.php), `updates/100.php`–`107.php`, and [Call_center_pro_model.php](file:///C:/wamp64/www/ci3/perfex-crm/modules/call_center_pro/models/Call_center_pro_model.php):

| Table | Purpose | Key Columns & Mechanics |
| :--- | :--- | :--- |
| `tblleads` | Perfex core leads | `id`, `name`, `phonenumber` (plaintext), `email`, `city`, `source`, `assigned`, `addedfrom`, `status`, `lastcontact`, `last_status_change`, `dateadded` |
| `tblleads_status` | Perfex status / Kanban columns | Mixed ~29 stages across 4 verticals (`Energy`, `Insurance`, `INPI`, `Accounting`) |
| `tblccp_leads` | 1:1 CCP extension (`uk_lead_id`) | `lead_id`, `first_name`, `last_name`, `pipeline_stage`, `next_call_date` (`DATE`), `callback_datetime` (`DATETIME`), `agent_comment`, `campaign_id`, `service_type`, plus hardcoded vertical columns (`project_type`, `housing_type`, `surface`, `category`, `insurance_type`, `client_type`, `age`, `profession`, `current_insurance`, `contract_expiry_date`, `interest_level`, `priority`, `inpi_type`, `accounting_type`, `company_name`, `annual_revenue`) |
| `tblccp_campaigns` & `tblccp_campaign_agents` | Campaign catalog & agent mapping | `id`, `name`, `description`, `service_type`; `uk_campaign_staff(campaign_id, staff_id)` |
| `tblccp_call_logs` | Manual + auto-CDR call outcomes | `lead_id`, `call_date`, `call_result`, `agent_note`, `staff_id`, `extension` |
| `tblccp_rdv` | Appointments (`RDV`) | `lead_id`, `rdv_date`, `team`, `intervention_type`, `notes`, `staff_id` |
| `tblccp_pbx_logs` | Synced Asterisk CDR rows | `uniqueid` (UNIQUE), `caller_number`, `dest_number`, `duration`, `billsec`, `disposition`, `direction`, `call_date`, `lead_id`, `contact_id` |
| `tblccp_staff_extensions` | Agent extension / mobile fallback | `staff_id` (UNIQUE), `extension` (`VARCHAR(100)` supporting `10101` or `0763...@Trunk_...`) |
| `tbllead_activity_log` | Perfex native timeline | Human-readable strings (`log_lead_activity`) |

---

## 3. How Base 1 Telephony & Masking Currently Operate

### 3.1 Dialing, Status Polling & CDR Sync
1. **Initiation (`Call_center_pro::dial()` → `ccp_ami_originate()`):**
   - Opens raw TCP socket (`fsockopen`) to FreePBX Asterisk Manager Interface (`ccp_ami_host:5038`) and sends `Action: Login` + `Action: Originate` (`Async: yes`).
   - Supports three extension modes:
     - **Plain extension** (`10101`): `Local/10101@from-internal/n` (or `PJSIP/10101` in `direct` mode) rings desk/Zoiper first, then bridges prospect.
     - **Mobile fallback** (`0763477033@Trunk_33547740462`): dials agent mobile via provider trunk, then bridges prospect.
     - **Full channel** (`PJSIP/...` or `Local/...`).
   - Passes FreePBX recording variables (`__FROMEXTEN`, `__AMPUSER`, `__REC_POLICY_MODE=force`, `__CALL_RECORDING_STATE=FORCE_ON`, `__REC_FORCE_MODE=yes`) while avoiding `AUDIOHOOK_INHERIT` / `__MIXMON_DIAL` to prevent duplicate MixMonitor recordings.
2. **Polling (`softphone.js` → `call_status()` → `ccp_ami_call_status()`):**
   - Polls every 4 seconds after a 10-second grace period via `Action: Status`.
3. **CDR Matching (`get_call_cdr()` / cron `ccp_sync_cdr()`):**
   - Connects directly via `mysqli` to external `asteriskcdrdb.cdr`, matching the last 9 digits of `src` or `dst`.

### 3.2 Critical Security & Operational Weaknesses in Base 1 (Why Base 2 Replaces It)

| Category | Observed Defect in `C:\wamp64\www\ci3\perfex-crm\modules\call_center_pro` | Impact / Risk |
| :--- | :--- | :--- |
| **Phone Masking Bypass** | `agent_view.php` (L127), `_callbacks_panel.php` (L47, L55, L67, L92, L100, L107), and `lead_detail.php` (L202) print raw `phonenumber` / `data-phone` / PBX numbers in HTML. `ccp_mask_phone()` also exposes the first 2 digits (`06••••42`) instead of hiding prefix (`•• •• •• 42`). | Agents can view raw numbers in DOM / network / PBX logs despite `ccp_hide_phone_numbers = 1`. |
| **Missing Ownership Auth** | `Call_center_pro::get_lead_data()` and `Call_center_pro_model::get_lead()` do not check `assigned === staff_id`; `dial()` accepts an arbitrary POSTed `number` when `lead_id` is omitted and does not verify `assigned` when `lead_id` is provided. | Any logged-in staff user can inspect or dial leads assigned to other agents. |
| **AMI Credential & Output Leak** | `Call_center_pro::dial()` returns `ami_connection` (`host`, `port`, `username`), `ami_command`, and `ami_raw_output` in the browser JSON response (`softphone.js` logs it to `console.log`). | Infrastructure topology and AMI usernames leak to every agent browser console. |
| **Split Callback Fields** | `log_call()` writes `next_call_date` (`DATE`), while `get_agent_leads()` sorts priority by `callback_datetime` (`DATETIME`). Agent quick-result modal only accepts `type="date"` (no time). | Scheduled callbacks fail to sort accurately by time and can miss priority ordering. |
| **Modal-Heavy Agent Flow** | Scheduling RDVs (`#ccp-rdv-modal`), qualifying (`#ccp-qualify-modal`), and callbacks (`#ccp-callback-date-overlay`) all require popups; `agent_view.js` uses `setTimeout(advanceToNext, 800)` without transactional guarantee or draft recovery; missing `Wrong Number` outcome. | Slow processing, lost notes on network error, inconsistent stage transitions. |
| **Auto-CDR Pollutes Outcomes** | `softphone.js` `autoLogCall()` maps every `ANSWERED` CDR to `'Callback'` (`log_call(..., is_auto_cdr: true)`), mixing technical telephony events with agent dispositions. | Fake `'Callback'` entries and inflated call counts on dashboards. |
| **Flawed Dashboard KPIs** | `get_kpi_summary()` counts `COUNT(*)` logs (not unique leads worked), includes `Appointment Booked` inside `total_interested`, and divides `total_rdv / total_calls` as conversion. | Managers cannot trust conversion or productivity numbers. |
| **Rigid CSV Import** | `Import_ccp_leads.php` forces a fixed 29-column positional schema with no header mapping, no Excel support, silent `"/"` fallback for blank names, un-normalized string duplicate checks, no possible-duplicate queue, and no rollback. | Duplicates slip in (`06...` vs `+336...`) and imports cannot be reversed cleanly. |
| **Telephony Bugs in Base 1** | `call_status()` strips `@` (`preg_replace('/[^0-9+]/', '', $extension)`), breaking mobile fallback polling; `get_call_cdr()` ignores its `$since` parameter and grabs `LIMIT 1` by 9-digit suffix. | Mobile-fallback status polling fails and CDR matching can attach the wrong call. |

---

## 4. Architectural Conclusion for HSB BPO Core (Base 2)

1. **Zero Coupling to Perfex Core or `tblccp_*`:** Base 2 owns its own Next.js codebase, MySQL 8 database (`hsb_bpo_core`), authentication, lead lifecycle, callbacks, appointments, and audit logs.
2. **Do Not Proxy Base 1 AJAX Endpoints:** Because Base 1's `dial()`, `call_status()`, and `get_call_cdr()` rely on Perfex admin sessions + CSRF (`APP_CSRF_PROTECTION = true`), lack ownership enforcement, and leak AMI metadata, Base 2 must **never** call them directly.
3. **Telephony Kept Safely Disabled Until Phase 8 Approval:** Base 2 implements a `TelephonyProvider` abstraction defaulting to `"none"` (`Appeler via Astra*` disabled with clear staging notice). Real calling activates only after client approval of the dedicated signed Astra Broker specification (`04_ASTRA_TELEPHONY_FEASIBILITY_AND_BROKER.md`).
