import { execSync } from "node:child_process";

const buildEnv = {
  ...process.env,
  RAYON_NUM_THREADS: process.env.RAYON_NUM_THREADS || "1",
  TOKIO_WORKER_THREADS: process.env.TOKIO_WORKER_THREADS || "1",
  UV_THREADPOOL_SIZE: process.env.UV_THREADPOOL_SIZE || "2",
  NEXT_TELEMETRY_DISABLED: "1",
};

console.log("[build] Generating Prisma Client...");
execSync("npx prisma generate", { stdio: "inherit", env: buildEnv });

console.log("[build] Building Next.js with low-overhead in-process webpack...");
execSync("npx next build --webpack", { stdio: "inherit", env: buildEnv });
