# Call Center Pro — Mobile Agent Fallback Setup Guide

## Overview
This guide explains how to set up the **Mobile Fallback Mode** in Call Center Pro when agent desk extensions (like 10101) are not registered in FreePBX. This solution allows agents to receive calls on their mobile phones, which are then bridged to prospects through the working trunk.

---

## Scenario: Extension 10101 Not Registered

You have:
- ✅ FreePBX running and reachable
- ✅ Provider trunks working (verified with test: `channel originate PJSIP/0763477033@Trunk_33547740462`)
- ✅ Outbound calls working through Keyyo trunk
- ❌ Extension 10101 not registered in FreePBX
- ❌ CRM fails when trying to call extension 10101

**Solution:** Use Mobile Fallback Mode

---

## Setup Steps

### Step 1: Configure Trunk Name in CRM Settings

1. Go to **Settings → Call Center Pro**
2. Scroll to **Channel & Staff Extensions** section
3. Find **"Outbound Trunk Name"** field
4. Enter your working trunk name exactly as it appears in FreePBX

   **Example:** `Trunk_33547740462`

   ⚠️ **Important:** This is the trunk used in the successful test command:
   ```
   channel originate PJSIP/0763477033@Trunk_33547740462 application Playback hello-world
   ```

5. Click **Save**

---

### Step 2: Set Agent Extension to Mobile Fallback Format

1. Go to **Settings → Call Center Pro**
2. Scroll to **Staff Extensions** table
3. For the agent (e.g., Stefane Levy), edit the extension field:

   **Format:**
   ```
   MobileNumber@TrunkName
   ```

   **Example:**
   ```
   0763477033@Trunk_33547740462
   ```

   **Breakdown:**
   - `0763477033` = Agent's mobile phone number
   - `@` = Separator
   - `Trunk_33547740462` = The trunk name from Step 1

4. Click **Save**

---

### Step 3: Verify Setup

1. Log in as the agent (e.g., Stefane Levy)
2. Go to a lead detail page
3. Click the **Call** button next to a phone number
4. **Expected behavior:**
   - ✅ Agent's mobile phone rings immediately
   - ✅ Agent answers the phone
   - ✅ CRM automatically calls the prospect and bridges them to the agent
   - ✅ Call log is created in CRM

---

## How Mobile Fallback Works

```
┌─────────────────────────────────────────────────────────────────┐
│  When Agent Clicks "Call" in CRM                                │
└─────────────────────────────────────────────────────────────────┘

1. CRM sends Originate command to AMI:
   Channel: PJSIP/0763477033@Trunk_33547740462
   Application: Dial
   Data: PJSIP/ProspectNumber@Trunk_33547740462

2. FreePBX receives Originate
   ↓
3. Trunk routes call to agent's mobile (0763477033)
   ↓
   👤 Agent's phone RINGS
   
4. Agent picks up phone
   ↓
   ✅ Call answered
   
5. CRM's Dial application bridges the prospect
   ↓
   📞 Agent connected to prospect
   
6. Call ends → CRM fetches CDR and creates log
```

---

## Alternative: Plain Extension (10101)

If you later register extension 10101 in FreePBX, you can revert to normal mode:

1. Go to **Settings → Call Center Pro → Staff Extensions**
2. Change agent extension to just: `10101`
3. Click **Save**

Now CRM will ring the desk phone (extension 10101) instead of mobile.

---

## Troubleshooting

### Mobile phone doesn't ring

**Check 1:** Is the trunk name correct?
- Go to **Settings → Call Center Pro → Outbound Trunk Name**
- Verify it matches the trunk in FreePBX exactly
- Re-test the successful command: `channel originate PJSIP/0763477033@Trunk_33547740462`

**Check 2:** Is the mobile number correct in the extension field?
- Go to **Settings → Call Center Pro → Staff Extensions**
- Verify format is exactly: `0763477033@Trunk_33547740462`
- No spaces, no typos

**Check 3:** Does the agent have call forwarding issues?
- Test: Call the mobile number directly from a different phone
- If it doesn't ring, the mobile network may be blocking it

**Check 4:** Is AMI connection working?
- Go to **Settings → Call Center Pro → AMI Connection**
- Click **Test AMI Connection** button
- Verify it says "Connection successful!"

---

## Important Notes

### ✅ What Mobile Fallback Does

- Agent receives **incoming call on mobile**
- CRM automatically dials prospect **through working trunk**
- **No softphone needed** — uses agent's regular mobile
- **Works immediately** — no registration required
- **Full CDR support** — calls logged automatically

### ❌ What Mobile Fallback Does NOT Do

- Does NOT require 10101 to be registered
- Does NOT need SIP registration
- Does NOT need softphone software
- Does NOT block normal calls — agent's mobile still works as usual
- Does NOT require trunk registration changes

---

## Quick Reference: Extension Formats

| Format | Example | Mode | Use Case |
|--------|---------|------|----------|
| Plain number | `10101` | Normal | Desk phone with registered extension |
| Mobile + Trunk | `0763477033@Trunk_33547740462` | Mobile Fallback | No registered extension, use mobile |
| Full channel | `PJSIP/0763477033@Trunk_33547740462` | Full Channel | Advanced (same as mobile fallback) |

---

## Testing the Call Flow

**Step 1:** Create a test lead with a prospect phone number
```
Name: John Test
Phone: 0612345678
Assigned to: Stefane Levy
```

**Step 2:** Click the Call button

**Step 3:** Your mobile rings → answer it

**Step 4:** Wait 2-3 seconds → prospect's phone rings on agent's line

**Step 5:** To hang up, click the Hang Up button in the CRM softphone widget

**Step 6:** Check Call History → should show the call logged with duration

---

## Support

If issues persist:
1. Check **Settings → Call Center Pro** and verify all settings are correct
2. Check **Activity Log** for error messages (admin only)
3. Run **CDR Sync → Sync Now** to manually sync recent calls
4. Verify the working test command still works:
   ```
   channel originate PJSIP/0763477033@Trunk_33547740462 application Playback hello-world
   ```

---

**Version:** 1.0  
**Last Updated:** 2026-05-12
