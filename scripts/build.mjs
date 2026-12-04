import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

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

/**
 * Node 22 resolves `"module-sync": "./require.mjs"` on CJS require() calls,
 * whereas @vercel/nft in Next 16 only traces `"default"`/`.js` files.
 * Append any sibling `.mjs` entry files referenced by `"module-sync"` / `"import"`
 * so Hostinger's publish packager always copies them into deployment bundles.
 */
function ensureModuleSyncEntriesTraced(nextDir) {
  if (!fs.existsSync(nextDir)) return;

  const nftFiles = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.name.endsWith(".nft.json")) {
        nftFiles.push(fullPath);
      }
    }
  };
  walk(nextDir);

  let updatedCount = 0;
  for (const nftPath of nftFiles) {
    const nftDir = path.dirname(nftPath);
    const trace = JSON.parse(fs.readFileSync(nftPath, "utf8"));
    if (!Array.isArray(trace.files)) continue;

    const existing = new Set(trace.files);
    const additions = [];

    for (const relPath of trace.files) {
      if (path.basename(relPath) !== "package.json") continue;
      const pkgAbs = path.resolve(nftDir, relPath);
      if (!fs.existsSync(pkgAbs)) continue;

      const raw = fs.readFileSync(pkgAbs, "utf8");
      if (!raw.includes("module-sync")) continue;

      const pkgDir = path.dirname(pkgAbs);
      for (const sibling of ["require.mjs", "index.mjs"]) {
        const siblingAbs = path.join(pkgDir, sibling);
        if (!fs.existsSync(siblingAbs)) continue;
        const siblingRel = path.relative(nftDir, siblingAbs).split(path.sep).join("/");
        if (!existing.has(siblingRel)) {
          existing.add(siblingRel);
          additions.push(siblingRel);
        }
      }
    }

    if (additions.length > 0) {
      trace.files.push(...additions);
      fs.writeFileSync(nftPath, JSON.stringify(trace));
      updatedCount += additions.length;
    }
  }

  if (updatedCount > 0) {
    console.log(`[build] Added ${updatedCount} Node 22 module-sync entry references to .nft.json traces.`);
  }
}

ensureModuleSyncEntriesTraced(path.resolve(process.cwd(), ".next"));
