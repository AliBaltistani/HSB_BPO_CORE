import crypto from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import {
  computePhoneHash,
  decryptPhoneForServerBroker,
  encryptPhoneNumber,
  formatMaskedPhone,
  normalizeAndProtectPhone,
  normalizeEmail,
} from "@/server/crypto/phone";
import { sanitizeAuditPayload } from "@/server/audit/redact";
import { SETTING_REGISTRY, getDefaultSettingsMap } from "@/config/settingsRegistry";
import { getDayBoundsInTimezone, parseLocalDateTimeInput } from "@/lib/date-tz";
import {
  formatPhoneDisplayLabel,
  resolveActiveDispositionCode,
  resolveActivityTitle,
} from "@/lib/lead-display";
import { resetEnvCacheForTest } from "@/config/env";

describe("Phone cryptography, masking, audit redaction, and registries", () => {
  beforeAll(() => {
    if (!process.env.PHONE_ENCRYPTION_KEY) {
      process.env.PHONE_ENCRYPTION_KEY = crypto.randomBytes(32).toString("hex");
    }
    if (!process.env.PHONE_HASH_KEY) {
      process.env.PHONE_HASH_KEY = crypto.randomBytes(32).toString("hex");
    }
    resetEnvCacheForTest();
  });

  it("encrypts and decrypts E.164 phones with unique random IVs and detects tampering", () => {
    const e164 = "+33612345601";
    const c1 = encryptPhoneNumber(e164);
    const c2 = encryptPhoneNumber(e164);

    expect(c1).not.toBe(c2);
    expect(c1.startsWith("v1:")).toBe(true);
    expect(decryptPhoneForServerBroker(c1)).toBe(e164);
    expect(decryptPhoneForServerBroker(c2)).toBe(e164);

    const tampered = `${c1.slice(0, -2)}ff`;
    expect(() => decryptPhoneForServerBroker(tampered)).toThrow();
  });

  it("normalizes valid local and E.164 phones deterministically and handles missing/invalid inputs", () => {
    const localFr = normalizeAndProtectPhone("06 12 34 56 01", "FR", 4, 2);
    const e164Fr = normalizeAndProtectPhone("+33612345601", "FR", 4, 2);

    expect(localFr.phoneState).toBe("VALID");
    expect(localFr.e164).toBe("+33612345601");
    expect(localFr.phoneMasked).toBe("+336******01");
    expect(localFr.phoneHash).toHaveLength(64);
    expect(localFr.phoneHash).toBe(e164Fr.phoneHash);
    expect(localFr.phoneHash).toBe(computePhoneHash("+33612345601"));

    expect(formatMaskedPhone("+33612", 4, 2)).toBe("******");

    const missing = normalizeAndProtectPhone("   ", "FR");
    expect(missing.phoneState).toBe("MISSING");
    expect(missing.phoneCiphertext).toBeNull();

    const invalid = normalizeAndProtectPhone("123-not-a-phone", "FR");
    expect(invalid.phoneState).toBe("INVALID");
    expect(invalid.phoneHash).toBeNull();
  });

  it("normalizes valid emails and rejects invalid emails", () => {
    expect(normalizeEmail("  Contact@Exemple.TEST  ")).toBe("contact@exemple.test");
    expect(normalizeEmail("")).toBeNull();
    expect(normalizeEmail("invalid-email")).toBeNull();
  });

  it("redacts sensitive keys recursively and serializes BigInt values", () => {
    const input = {
      leadId: BigInt(42),
      passwordHash: "argon2-secret-value",
      nested: {
        phoneCiphertext: "v1:secret:tag:data",
        phoneMasked: "+336******01",
        token: "jwt-token",
      },
    };

    const sanitized = sanitizeAuditPayload(input) as Record<string, unknown>;
    expect(sanitized.leadId).toBe("42");
    expect(sanitized.passwordHash).toBe("[REDACTED]");
    const nested = sanitized.nested as Record<string, unknown>;
    expect(nested.phoneCiphertext).toBe("[REDACTED]");
    expect(nested.token).toBe("[REDACTED]");
    expect(nested.phoneMasked).toBe("+336******01");
  });

  it("exposes expected zero-hardcode defaults and safe Europe/Paris date parsing", () => {
    const defaults = getDefaultSettingsMap();
    expect(SETTING_REGISTRY["telephony.provider"].defaultValue).toBe("none");
    expect(defaults["telephony.provider"]).toBe("none");
    expect(defaults["workbench.retryNoAnswerCooldownHours"]).toBe(4);
    expect(defaults["ui.defaultLocale"]).toBe("fr");

    const parsedWinter = parseLocalDateTimeInput("2026-01-15T14:30", "Europe/Paris");
    expect(parsedWinter?.toISOString()).toBe("2026-01-15T13:30:00.000Z");

    const bounds = getDayBoundsInTimezone(new Date("2026-01-15T12:00:00Z"), "Europe/Paris");
    expect(bounds.endOfDayUtc.getTime()).toBeGreaterThan(bounds.startOfDayUtc.getTime());
  });

  it("strips copied directional Unicode marks on phones, separates MISSING vs INVALID labels, and resolves localized activity titles", () => {
    const pasted = normalizeAndProtectPhone("\u202A+92\u00A0300\u200B1234567\u202C", "FR", 4, 2);
    expect(pasted.phoneState).toBe("VALID");
    expect(pasted.e164).toBe("+923001234567");
    expect(pasted.phoneMasked).toBe("+923*******67");

    expect(
      formatPhoneDisplayLabel("VALID", "+336******01", {
        missing: "Missing number",
        invalid: "Invalid number",
      })
    ).toBe("+336******01");
    expect(
      formatPhoneDisplayLabel("INVALID", null, {
        missing: "Missing number",
        invalid: "Invalid number",
      })
    ).toBe("Invalid number");
    expect(
      formatPhoneDisplayLabel("MISSING", null, {
        missing: "Missing number",
        invalid: "Invalid number",
      })
    ).toBe("Missing number");

    const tOut = (code: string) => `OUT:${code}`;
    const tHist = (key: string) => `HIST:${key}`;
    expect(
      resolveActivityTitle(
        { activityType: "NOTE", summary: "Fiche lead créée manuellement" },
        { tOut, tHist }
      )
    ).toBe("HIST:summaryCreatedManual");
    expect(
      resolveActivityTitle(
        { activityType: "NOTE", summary: "Lead created manually" },
        { tOut, tHist }
      )
    ).toBe("HIST:summaryCreatedManual");
    expect(
      resolveActivityTitle(
        { activityType: "CALL_OUTCOME", summary: "x", dispositionCode: "INTERESTED" },
        { tOut, tHist }
      )
    ).toBe("OUT:INTERESTED");

    const dispList = [
      { code: "NO_ANSWER", targetStatusCode: "NO_ANSWER" },
      { code: "CALLBACK", targetStatusCode: "CALLBACK" },
      { code: "INTERESTED", targetStatusCode: "INTERESTED" },
      { code: "APPOINTMENT", targetStatusCode: "APPOINTMENT_CONFIRMED" },
      { code: "NOT_INTERESTED", targetStatusCode: "LOST_INVALID" },
      { code: "WRONG_NUMBER", targetStatusCode: "LOST_INVALID" },
    ];
    expect(resolveActiveDispositionCode("NEW", [], dispList)).toBe("");
    expect(resolveActiveDispositionCode("CALLBACK", [], dispList)).toBe("CALLBACK");
    expect(
      resolveActiveDispositionCode(
        "LOST_INVALID",
        [{ activityType: "CALL_OUTCOME", dispositionCode: "WRONG_NUMBER" }],
        dispList
      )
    ).toBe("WRONG_NUMBER");
    expect(
      resolveActiveDispositionCode(
        "LOST_INVALID",
        [{ activityType: "CALL_OUTCOME", dispositionCode: "NOT_INTERESTED" }],
        dispList
      )
    ).toBe("NOT_INTERESTED");
  });
});
