import { existsSync } from "node:fs";
import path from "node:path";

const envPath = path.resolve(process.cwd(), ".env");
if (existsSync(envPath) && typeof process.loadEnvFile === "function") {
  try {
    process.loadEnvFile(envPath);
  } catch {
    // Hostinger hPanel env vars may already be set directly
  }
}

const errors = [];
const warnings = [];

const [major, minor] = process.versions.node.split(".").map((n) => Number.parseInt(n, 10));
if (major < 20 || (major === 20 && minor < 11)) {
  errors.push(`Node.js >= 20.11.0 required (current: ${process.versions.node}).`);
}

const databaseUrl = process.env.DATABASE_URL?.trim();
if (!databaseUrl) {
  errors.push("DATABASE_URL is missing.");
} else if (/perfex/i.test(databaseUrl)) {
  errors.push("DATABASE_URL points to a Perfex (Base 1) database, which is forbidden.");
}

const authSecret = process.env.AUTH_SECRET?.trim();
if (!authSecret || authSecret.length < 32 || authSecret.includes("replace-with")) {
  errors.push("AUTH_SECRET must be set to a random string of at least 32 characters.");
}

for (const keyName of ["PHONE_ENCRYPTION_KEY", "PHONE_HASH_KEY"]) {
  const val = process.env[keyName]?.trim();
  if (!val || !/^[a-fA-F0-9]{64}$/.test(val) || /^0+$/.test(val)) {
    errors.push(`${keyName} must be set to a non-zero 64-character hex string (32 bytes).`);
  }
}

const appBaseUrl = process.env.APP_BASE_URL?.trim();
if (!appBaseUrl) {
  errors.push("APP_BASE_URL is missing.");
} else {
  try {
    const parsed = new URL(appBaseUrl);
    if (process.env.NODE_ENV === "production" && parsed.hostname === "localhost") {
      warnings.push("APP_BASE_URL uses localhost while NODE_ENV=production.");
    }
    if (
      process.env.NODE_ENV === "production" &&
      parsed.protocol === "https:" &&
      process.env.TRUST_PROXY !== "true"
    ) {
      warnings.push(
        'APP_BASE_URL uses https:// in production — set TRUST_PROXY="true" behind Hostinger TLS proxy.'
      );
    }
  } catch {
    errors.push("APP_BASE_URL is not a valid URL.");
  }
}

if (process.argv.includes("--db") && databaseUrl && errors.length === 0) {
  try {
    const { PrismaClient } = await import("@prisma/client");
    const client = new PrismaClient();
    await client.$queryRaw`SELECT 1`;
    await client.$disconnect();
    console.log("[preflight] MySQL connectivity verified.");
  } catch (err) {
    errors.push(`MySQL connectivity check failed: ${err instanceof Error ? err.message : String(err)}`);
  }
}

for (const w of warnings) {
  console.warn(`[preflight] WARNING: ${w}`);
}

if (errors.length > 0) {
  for (const e of errors) {
    console.error(`[preflight] ERROR: ${e}`);
  }
  process.exit(1);
}

console.log(`[preflight] OK (Node ${process.versions.node}, ready for deployment).`);
