import crypto from "node:crypto";
import { parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js";
import { getRequiredSecret } from "@/config/env";

const AES_ALGORITHM = "aes-256-gcm";
const CIPHER_VERSION = "v1";
const IV_BYTES = 12;

export type ProtectedPhoneResult = {
  phoneState: "VALID" | "MISSING" | "INVALID";
  e164: string | null;
  phoneCiphertext: string | null;
  phoneMasked: string | null;
  phoneHash: string | null;
};

function hexKeyToBuffer(hexKey: string): Buffer {
  return Buffer.from(hexKey, "hex");
}

export function encryptPhoneNumber(e164Phone: string): string {
  const key = hexKeyToBuffer(getRequiredSecret("PHONE_ENCRYPTION_KEY"));
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(AES_ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(e164Phone, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `${CIPHER_VERSION}:${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptPhoneForServerBroker(payload: string): string {
  const parts = payload.split(":");
  if (parts.length !== 4 || parts[0] !== CIPHER_VERSION) {
    throw new Error("Unsupported encrypted phone payload format.");
  }

  const [, ivHex, tagHex, ctHex] = parts;
  if (!ivHex || !tagHex || !ctHex) {
    throw new Error("Malformed encrypted phone payload.");
  }

  const key = hexKeyToBuffer(getRequiredSecret("PHONE_ENCRYPTION_KEY"));
  const iv = Buffer.from(ivHex, "hex");
  const authTag = Buffer.from(tagHex, "hex");
  const ciphertext = Buffer.from(ctHex, "hex");

  const decipher = crypto.createDecipheriv(AES_ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString("utf8");
}

export function computePhoneHash(normalizedE164: string): string {
  const key = hexKeyToBuffer(getRequiredSecret("PHONE_HASH_KEY"));
  return crypto.createHmac("sha256", key).update(normalizedE164, "utf8").digest("hex");
}

export function formatMaskedPhone(
  normalizedE164: string,
  prefixDigits: number = 4,
  suffixDigits: number = 2
): string {
  const clean = normalizedE164.trim();
  if (clean.length <= prefixDigits + suffixDigits) {
    return "*".repeat(Math.max(clean.length, 4));
  }
  const head = clean.slice(0, prefixDigits);
  const tail = clean.slice(clean.length - suffixDigits);
  const hiddenCount = clean.length - prefixDigits - suffixDigits;
  return `${head}${"*".repeat(hiddenCount)}${tail}`;
}

export function normalizeEmail(rawEmail: string | null | undefined): string | null {
  if (!rawEmail) return null;
  const trimmed = rawEmail.trim().toLowerCase();
  if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return null;
  }
  return trimmed;
}

export function normalizeAndProtectPhone(
  rawPhone: string | null | undefined,
  defaultCountry: string = "FR",
  prefixDigits: number = 4,
  suffixDigits: number = 2
): ProtectedPhoneResult {
  const cleaned = (rawPhone ?? "")
    .replace(/[\u200B-\u200F\uFEFF\u202A-\u202E\u2066-\u2069]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) {
    return {
      phoneState: "MISSING",
      e164: null,
      phoneCiphertext: null,
      phoneMasked: null,
      phoneHash: null,
    };
  }

  const parsed = parsePhoneNumberFromString(cleaned, defaultCountry as CountryCode);
  if (!parsed || !parsed.isValid()) {
    return {
      phoneState: "INVALID",
      e164: null,
      phoneCiphertext: null,
      phoneMasked: null,
      phoneHash: null,
    };
  }

  const e164 = parsed.number;
  return {
    phoneState: "VALID",
    e164,
    phoneCiphertext: encryptPhoneNumber(e164),
    phoneMasked: formatMaskedPhone(e164, prefixDigits, suffixDigits),
    phoneHash: computePhoneHash(e164),
  };
}
