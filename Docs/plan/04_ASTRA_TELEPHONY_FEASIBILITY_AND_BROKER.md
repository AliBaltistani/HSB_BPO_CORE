# Astra VoIP / Call Center Pro — Integration Feasibility & Broker Design

> **Status:** Feasibility Assessment & Proposed Architecture (Phase 8 Gate — **NO code connecting to Base 1 or PBX may be implemented without explicit client approval**).  
> **Source Evidence:** `C:\wamp64\www\ci3\perfex-crm\modules\call_center_pro\` (v3.4.2).

---

## 1. Feasibility Findings From Base 1 Source Inspection

1. **No External REST API Exists in Base 1:**
   - All telephony actions in `Call_center_pro.php` (`dial`, `call_status`, `hangup`, `get_call_cdr`) are CodeIgniter admin session endpoints protected by `is_staff_logged_in()`, `is_ajax_request()`, and `APP_CSRF_PROTECTION = true`.
2. **Base 1 Endpoints Are Not Safe to Reuse Directly:**
   - `dial()` returns `ami_connection` (`host`, `port`, `username`), `ami_command`, and `ami_raw_output` in JSON.
   - `dial()` does not enforce agent ownership on `lead_id` and accepts arbitrary `number` parameters.
   - `call_status()` strips `@` from extensions, breaking mobile fallback (`0763...@Trunk_...`).
   - `get_call_cdr()` matches only by `RIGHT(9)` phone digits and ignores `$since`, returning raw `src`/`dst` numbers.
3. **FreePBX / Asterisk Interaction Pattern:**
   - Base 1 connects to Asterisk AMI (port `5038`) to run `Action: Originate` (`Async: yes`) against `Local/<ext>@from-internal/n`, `PJSIP/<ext>`, or `<mobile>@Trunk_<name>`, passing FreePBX MixMonitor variables (`__FROMEXTEN`, `__AMPUSER`, `__REC_POLICY_MODE=force`).
   - Base 1 queries `asteriskcdrdb.cdr` by `uniqueid` / phone suffix after hangup.
4. **Architectural Prohibitions for Base 2:**
   - Base 2 (`HSB BPO Core`) must **never** connect directly to Asterisk AMI/ARI (`5038`), must **never** hold PBX or `asteriskcdrdb` credentials, and must **never** call Perfex's browser AJAX endpoints.

---

## 2. Production-Ready Integration Architecture (When Approved)

### 2.1 Recommended Option A — Standalone Signed Astra Dial Broker (Zero Perfex Edits)
Deploy a tiny, isolated HTTPS Dial Broker service on the client's telephony/intranet perimeter (next to FreePBX) with HMAC-SHA256 request signing + IP allowlist + bearer secret. Perfex CRM (`C:\wamp64\www\ci3\perfex-crm`) remains **100% unmodified**.

### 2.2 Alternative Option B — Approved Minimal Bridge Inside `call_center_pro`
If the client prefers not to host a separate micro-broker, add one dedicated signed-API route to `call_center_pro` (only after explicit written approval) that verifies HMAC signature + timestamp, reuses `ccp_ami_originate()` internally, **strips all AMI host/command/output fields**, and emits verified CDR callbacks by `correlationId`.

### 2.3 End-to-End Masked Call Flow in Base 2
1. **Browser → Base 2 (`POST /api/leads/:publicId/call`):**
   - Sends only `leadPublicId` (zero phone numbers, zero extensions, zero PBX params).
2. **Base 2 Server Authorization & Decryption:**
   - Validates Auth.js session, `PERMISSIONS.LEAD_PROCESS_OWN`, `leadRepo` scope (`currentOwnerId === auth.userId`), `lead.phoneState === "VALID"`, and `user.sipExtension` configured by Admin.
   - Calls `decryptPhoneForServerBroker(lead.phoneEnc)` strictly in server memory.
   - Creates `CallSession` in `hsb_bpo_core` (`correlationId = crypto.randomUUID()`, `status = "INITIATING"`).
3. **Base 2 Server → Approved Astra Broker (`POST /broker/dial`):**
   - Payload: `{ correlationId, agentExtension, destinationE164, callerLabel: lead.company }`.
   - Broker runs AMI `Originate` and returns `{ accepted: true, channel }` (zero PBX credentials).
4. **Critical Softphone Screen Masking Check (`ConnectedLine`):**
   - In FreePBX/Asterisk bridged calls, Zoiper/desk phones may display the bridged prospect's number via `ConnectedLine` unless FreePBX/AMI sets `CallerID`/`CONNECTEDLINE(num,i)` or disables connected-line updates on Leg A. **Staging verification of Zoiper's screen is mandatory before production enablement.**
5. **Status & Verified CDR Correlation:**
   - Browser polls `GET /api/calls/:correlationId` (returns `{ status, durationSec, phoneMasked: "•• •• •• 42" }`).
   - Broker posts signed CDR events (`POST /api/webhooks/telephony`) with `{ correlationId, uniqueid, disposition, duration, billsec, timestamp, signature }`.
   - Only verified `CallSession` rows unlock `Call Attempts` and `Billsec` metrics on the Manager Dashboard.

---

## 3. Pre-Approval & Rollback Rule

- Until Phase 8 receives explicit client sign-off:
  - `system_settings["telephony.provider"]` stays `"none"`.
  - `Appeler via Astra*` stays disabled with clear notice.
  - Agents can keep dialing in the existing Astra UI if needed for legacy Base 1 leads.
  - Manager Dashboard reports `Call Attempts (PBX): Non disponible (intégration Astra non activée)`.
- Disabling Phase 8 at any time requires only switching `telephony.provider` back to `"none"` in `system_settings`—zero downtime, zero schema rollback needed.
