import { z } from "zod";

const booleanStringSchema = z
  .enum(["true", "false"])
  .default("false")
  .transform((val) => val === "true");

const envSchema = z.object({
  APP_BASE_URL: z.string().url().default("http://localhost:3000"),
  APP_TIMEZONE: z.string().min(1).default("Europe/Paris"),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  TRUST_PROXY: booleanStringSchema,
  AUTH_SECRET: z.string().optional(),
  AUTH_URL: z.string().url().optional(),
  DATABASE_URL: z.string().min(1).optional(),
  TEST_DATABASE_URL: z.string().min(1).optional(),
  PHONE_ENCRYPTION_KEY: z.string().optional(),
  PHONE_HASH_KEY: z.string().optional(),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),
});

export type AppEnv = z.infer<typeof envSchema>;

let cachedEnv: AppEnv | null = null;

export function getEnv(): AppEnv {
  if (cachedEnv) {
    return cachedEnv;
  }

  const parsed = envSchema.safeParse({
    APP_BASE_URL: process.env.APP_BASE_URL || undefined,
    APP_TIMEZONE: process.env.APP_TIMEZONE || undefined,
    NODE_ENV: process.env.NODE_ENV || undefined,
    TRUST_PROXY: process.env.TRUST_PROXY || undefined,
    AUTH_SECRET: process.env.AUTH_SECRET || undefined,
    AUTH_URL: process.env.AUTH_URL || undefined,
    DATABASE_URL: process.env.DATABASE_URL || undefined,
    TEST_DATABASE_URL: process.env.TEST_DATABASE_URL || undefined,
    PHONE_ENCRYPTION_KEY: process.env.PHONE_ENCRYPTION_KEY || undefined,
    PHONE_HASH_KEY: process.env.PHONE_HASH_KEY || undefined,
    LOG_LEVEL: process.env.LOG_LEVEL || undefined,
  });

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}

export function resetEnvCacheForTest(): void {
  cachedEnv = null;
}

export function getRequiredSecret(
  name: "AUTH_SECRET" | "PHONE_ENCRYPTION_KEY" | "PHONE_HASH_KEY"
): string {
  const env = getEnv();
  const value = env[name];

  if (!value) {
    throw new Error(`Missing required environment secret: ${name}`);
  }

  if (name === "PHONE_ENCRYPTION_KEY" || name === "PHONE_HASH_KEY") {
    if (!/^[a-fA-F0-9]{64}$/.test(value)) {
      throw new Error(
        `Invalid ${name}: expected a 64-character hexadecimal 256-bit key.`
      );
    }
  } else if (value.length < 32) {
    throw new Error(`Invalid ${name}: must be at least 32 characters.`);
  }

  return value;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(getEnv().DATABASE_URL);
}
