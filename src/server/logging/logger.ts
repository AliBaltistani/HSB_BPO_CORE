import pino from "pino";
import { getEnv } from "@/config/env";

const env = getEnv();

export const logger = pino({
  level: env.LOG_LEVEL,
  redact: {
    paths: [
      "password",
      "passwordHash",
      "*.password",
      "*.passwordHash",
      "*.phoneCiphertext",
      "*.phoneRaw",
      "req.headers.authorization",
      "req.headers.cookie",
    ],
    censor: "[REDACTED]",
  },
  base: {
    app: "hsb-bpo-core",
    env: env.NODE_ENV,
  },
});
