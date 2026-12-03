export type SanitizedJsonValue =
  | string
  | number
  | boolean
  | null
  | SanitizedJsonValue[]
  | { [key: string]: SanitizedJsonValue };

const SENSITIVE_KEY_PATTERN =
  /^(password|passwordhash|secret|token|cookie|authorization|phoneciphertext|phoneraw|phone_ciphertext|phone|amisecret|auth_secret|phone_encryption_key|phone_hash_key|database_url)$/i;

const REDACTED = "[REDACTED]";

function sanitizeUnknown(value: unknown, depth: number): SanitizedJsonValue {
  if (depth > 8) {
    return "[TRUNCATED]";
  }
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value === "bigint") {
    return value.toString();
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeUnknown(item, depth + 1));
  }
  if (typeof value === "object") {
    const out: { [key: string]: SanitizedJsonValue } = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(k)) {
        out[k] = REDACTED;
      } else {
        out[k] = sanitizeUnknown(v, depth + 1);
      }
    }
    return out;
  }
  return String(value);
}

export function sanitizeAuditPayload(payload: unknown): SanitizedJsonValue | undefined {
  if (payload === undefined || payload === null) {
    return undefined;
  }
  return sanitizeUnknown(payload, 0);
}
