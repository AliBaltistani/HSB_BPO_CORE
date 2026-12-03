# HSB BPO Core — Database & Security Architecture

> **Database:** Isolated MySQL 8 instance (`hsb_bpo_core`) via Prisma ORM.  
> **Timestamp Standard:** All timestamps stored in UTC `DATETIME(3)` and formatted consistently in the configured display timezone (`timezone.display = "Europe/Paris"`).

---

## 1. Entity-Relationship Overview & Schema Design

### 1.1 Conventions
- Internal primary keys: `BigInt @id @default(autoincrement()) @db.UnsignedBigInt` (fast joins/indexes).
- External identifiers: random `publicId` (`cuid`, `@unique`) used in all URLs and API DTOs—never expose sequential integer IDs externally.
- Soft deletion: `archivedAt DATETIME(3)?` on `leads` and `campaigns` (no physical deletion of operational history).
- Immutable append-only logs: `lead_activities` and `audit_logs` (enforced via runtime app code + optional MySQL DBA `REVOKE UPDATE, DELETE` in `prisma/grants-least-privilege.sql`).

### 1.2 Tables & Business Invariants

| Group | Models / Tables | Core Columns & Constraints |
| :--- | :--- | :--- |
| **RBAC & Users** | `roles`, `permissions`, `role_permissions`, `users` | `users.email` UNIQUE, `users.agent_code` UNIQUE, `is_active`, `token_version` (incremented on password/role/disable to invalidate JWTs immediately), `failed_logins`, `locked_until`, optional `sip_extension` (for Phase 8). `role_permissions(role_id, permission_id)` with `DataScope` (`OWN`, `TEAM`, `ALL`). |
| **Teams & Campaigns** | `teams`, `team_members`, `campaigns`, `campaign_teams` | `team_members(team_id, user_id)` UNIQUE, `is_manager`; `campaigns.code` UNIQUE, `colour`, `default_source`, `field_schema` JSON (optional per-campaign vertical metadata). `campaign_teams(campaign_id, team_id)` UNIQUE. |
| **Config Lookups** | `pipeline_stages`, `lead_statuses`, `dispositions`, `next_action_types` | `pipeline_stages` (`code`, `sort_order` UNIQUE, `drop_status_id`, `requires_reason`); `lead_statuses` (`code`, `tab_group`, `pipeline_stage_id`); `dispositions` (`code`, `requires_callback`, `requires_appointment`, `counts_as_worked`, `counts_as_reached`, `resulting_status_id`). |
| **Leads Core** | `leads` | `public_id` UNIQUE, `campaign_id`, `status_id`, `company`, `contact_name`, `contact_role`, `email`, `email_normalized` (indexed), `phone_enc` (`TEXT`, AES-256-GCM), `phone_hash` (`CHAR(64)`, HMAC-SHA256, indexed), `phone_last2` (`VARCHAR(4)`), `phone_state` (`VALID | MISSING | INVALID`), `city`, `postal_code`, `sector`, `zone_tag`, `source`, `extra` (`JSON`), `current_owner_id`, `next_action_type_id`, `next_action_at`, `last_activity_at`, `version` (`INT`, optimistic lock), `import_batch_id`, `archived_at`. |
| **Single-Owner Invariant** | `lead_assignments` | `lead_id`, `user_id`, `assigned_by_id`, `assigned_at`, `ended_at`, `reason`, **`active_lead_id BIGINT UNSIGNED UNIQUE NULL`**. Set to `lead_id` only while active (`ended_at IS NULL`) and `NULL` when closed. MySQL permits multiple `NULL`s while rejecting any concurrent second active assignment at DB constraint level. |
| **Activity Timeline** | `lead_activities` | Append-only events (`CALL_OUTCOME`, `NOTE`, `STATUS_CHANGE`, `ASSIGNMENT`, `IMPORT`, `CALLBACK`, `APPOINTMENT`), linking `lead_id`, `user_id`, `disposition_id`, `from_status_id`, `to_status_id`, `note`, `metadata` JSON. |
| **Callbacks** | `callbacks` | `public_id` UNIQUE, `lead_id`, `assignee_id`, `due_at`, `status` (`PENDING | DONE | RESCHEDULED | CANCELLED`), `note`, `created_activity_id`, `completed_activity_id`, **`pending_lead_id BIGINT UNSIGNED UNIQUE NULL`**. Guarantees at most 1 `PENDING` callback per lead; scheduling a new callback atomically transitions the prior one to `RESCHEDULED` with `pending_lead_id = NULL`. |
| **Appointments** | `appointments` | `public_id` UNIQUE, `lead_id`, `user_id`, `scheduled_at`, `status` (`SCHEDULED | CONFIRMED | COMPLETED | CANCELLED | NO_SHOW`), `note`, `activity_id`, `updated_at`. |
| **Imports & Duplicates** | `import_batches`, `import_rows`, `duplicate_reviews` | `import_batches` (`public_id`, `file_name`, `sha256`, `uploader_id`, `campaign_id`, `mapping_json`, `distribution_json`, `status`, counts, `reverted_at`, `reverted_by_id`); `import_rows` (`batch_id`, `row_number`, `raw_data` JSON, `mapped` JSON, `status`, `errors` JSON, `created_lead_id`); `duplicate_reviews` (`import_row_id` UNIQUE, `existing_lead_id`, `match_type`, `decision`, `decided_by_id`, `decided_at`). |
| **Audit & Settings** | `audit_logs`, `system_settings` | `audit_logs` (`actor_id`, `action_code`, `entity_type`, `entity_id`, `before_json`, `after_json`, `ip`, `user_agent`, `request_id`, `created_at`); `system_settings` (`key` PK, `value` JSON, `updated_by_id`). |
| **Future Telephony (Phase 8)** | `call_sessions` *(added only on Phase 8 approval)* | `correlation_id` UNIQUE, `lead_id`, `user_id`, `extension`, `provider`, `external_call_id`, `status`, `disposition`, `duration_sec`, `billsec`, `started_at`, `ended_at`. |

---

## 2. Phone Number Security & Zero-Leak Architecture

1. **Normalization & Classification (`src/server/crypto/phone.ts`):**
   - Uses `libphonenumber-js` (`parsePhoneNumberFromString(raw, defaultRegion)`).
   - Empty → `phoneState = "MISSING"`, all crypto fields `null`.
   - Invalid → `phoneState = "INVALID"`, all crypto fields `null` (flagged uncallable, never fabricated).
   - Valid → E.164 (`+33612345642`).
2. **Encryption at Rest (`AES-256-GCM`):**
   - 32-byte key loaded strictly from environment (`PHONE_ENCRYPTION_KEY`, 64 hex chars—never stored in MySQL).
   - Fresh random 12-byte IV per encryption + 16-byte GCM auth tag (`v1:<base64(iv + tag + ciphertext)>`).
3. **Duplicate Detection Hash (`HMAC-SHA256`):**
   - Keyed HMAC-SHA256 of normalized E.164 using `PHONE_HASH_SECRET` (minimum 32 chars in env). Non-reversible, rainbow-table resistant, uniform across formatting variants (`06 12 34 56 42`, `06.12.34.56.42`, `+33612345642`).
4. **Strict UI/API/Log Masking:**
   - `LEAD_SAFE_SELECT` in repositories **never selects `phoneEnc` or `phoneHash`**.
   - Only `phoneLast2` + `phoneState` are mapped by `leadMapper` to `•• •• •• 42` (`formatMaskedPhone`).
   - `decryptPhoneForServerBroker(phoneEnc)` is isolated for server-side Phase 8 brokered dialing only.
   - `pino` logger redacts `phone`, `phoneEnc`, `rawPhone`, `rawData`, `email`, `password`, `passwordHash`, `cookie`, `authorization`.
   - `auditRepo.record()` runs recursive `redactAuditPayload()` before saving JSON.
   - Masked CSV export runs `sanitizeCsvCell()` (`^\s*[=+\-@\t\r]` prefixed with `'`) to block spreadsheet formula injection, and is blocked (`403`) for `AGENT`.

---

## 3. Authentication, RBAC & Request Hardening

1. **Auth.js v5 Credentials + Argon2id:**
   - Passwords hashed with Argon2id (`@node-rs/argon2`).
   - Account lockout after `auth.maxFailedLogins` (`5`) failed attempts for `auth.lockoutMinutes` (`15`).
   - Session cookie `httpOnly: true`, `sameSite: "lax"`. Cookie `secure` flag and `__Secure-` prefix controlled cleanly via `AUTH_COOKIE_SECURE` / `AUTH_URL` (`https://` check) so plain-HTTP local/LAN staging never silently drops cookies while HTTPS production always enforces `Secure`.
2. **Per-Request DB Session Verification (`requirePageUser` / `requireApiUser`):**
   - Never trusts stale JWT claims alone: loads user from MySQL on every request, checking `isActive === true`, `lockedUntil === null || lockedUntil <= now`, `tokenVersion === jwt.tokenVersion`, and `system_settings["auth.sessionMaxAgeHours"]`.
   - Every dashboard page and API route enforces an explicit permission code (e.g., `/dashboard` requires `PERMISSIONS.DASHBOARD_VIEW_TEAM`, returning `404` for Agents).
3. **Single Chokepoint Scoping (`leadRepo`):**
   - `AGENT`: `{ archivedAt: null, currentOwnerId: auth.userId }`
   - `MANAGER`: `{ archivedAt: null, campaignId: { in: auth.campaignIds } }`
   - `ADMIN`: `{ archivedAt: null }`
   - Cross-scope single-record lookups return `404 NOT_FOUND` (never `403`, preventing ID enumeration).
   - Cross-team duplicate hits return a redacted out-of-scope indicator without disclosing another team's lead details.
4. **CSRF & Input Validation:**
   - Every POST/PATCH/DELETE API validates Zod strict schemas and runs `assertMutationRequest(req)`: enforces `application/json` (or `multipart/form-data` only on upload routes) and verifies `Origin` / `Referer` against trusted server `Host` / `AUTH_URL` host (never trusting unvalidated `X-Forwarded-Host` unless `TRUST_PROXY=true`).
