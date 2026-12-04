import { execSync } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

try {
  require.resolve("prisma/package.json");
} catch {
  console.log("[postinstall] Prisma CLI not present; skipping client generation.");
  process.exit(0);
}

console.log("[postinstall] Generating Prisma Client...");
execSync("npx prisma generate", { stdio: "inherit" });
