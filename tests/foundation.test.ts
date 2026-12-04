import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import frMessages from "../messages/fr.json";
import enMessages from "../messages/en.json";
import { NAV_ITEMS } from "@/config/nav.config";
import { ALL_PERMISSION_CODES } from "@/config/permissionsRegistry";
import { KPI_REGISTRY, computeSafeRatio } from "@/config/kpiRegistry";

function collectLeafKeys(obj: Record<string, unknown>, prefix = ""): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === "object" && !Array.isArray(v)) {
      keys.push(...collectLeafKeys(v as Record<string, unknown>, full));
    } else {
      keys.push(full);
    }
  }
  return keys.sort();
}

function walkTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkTsFiles(full));
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

describe("Foundation invariants", () => {
  it("maintains strict 1:1 translation key parity between fr.json and en.json", () => {
    const frKeys = collectLeafKeys(frMessages);
    const enKeys = collectLeafKeys(enMessages);
    expect(frKeys).toEqual(enKeys);
  });

  it("ensures every NAV_ITEMS labelKey and permission code resolves properly", () => {
    const frKeys = new Set(collectLeafKeys(frMessages));
    const validPermissions = new Set<string>(ALL_PERMISSION_CODES);

    for (const item of NAV_ITEMS) {
      expect(frKeys.has(item.labelKey)).toBe(true);
      expect(item.subPath.length).toBeGreaterThan(0);
      expect(item.subPath.startsWith("/")).toBe(false);
      for (const perm of item.requiredAnyPermissions) {
        expect(validPermissions.has(perm)).toBe(true);
      }
    }
  });

  it("ensures KPI registry labelKeys exist and computeSafeRatio never returns NaN/Infinity", () => {
    const frKeys = new Set(collectLeafKeys(frMessages));
    for (const kpi of KPI_REGISTRY) {
      expect(frKeys.has(kpi.labelKey)).toBe(true);
    }

    expect(computeSafeRatio(5, 0)).toBe(0);
    expect(computeSafeRatio(0, 0)).toBe(0);
    expect(computeSafeRatio(Number.NaN, 10)).toBe(0);
    expect(computeSafeRatio(3, 12)).toBe(25);
  });

  it("forbids direct process.env access inside src/ outside src/config/env.ts", () => {
    const srcRoot = path.resolve(process.cwd(), "src");
    const allowed = path.resolve(srcRoot, "config", "env.ts");
    const files = walkTsFiles(srcRoot);

    for (const file of files) {
      if (path.resolve(file) === allowed) continue;
      const source = fs.readFileSync(file, "utf8");
      expect(source, `Direct process.env read found in ${file}`).not.toMatch(
        /\bprocess\.env\b/
      );
    }
  });

  it("ensures every static useTranslations/getTranslations key used in src/ exists in fr.json and en.json", () => {
    const frKeySet = new Set(collectLeafKeys(frMessages));
    const enKeySet = new Set(collectLeafKeys(enMessages));
    const srcRoot = path.resolve(process.cwd(), "src");
    const files = walkTsFiles(srcRoot);
    const missing: string[] = [];

    for (const file of files) {
      const source = fs.readFileSync(file, "utf8");
      const decls = [
        ...source.matchAll(
          /const\s+(\w+)\s*=\s*(?:await\s+)?(?:useTranslations|getTranslations)\(\s*["']([^"']+)["']\s*\)/g
        ),
      ];
      for (const [, varName, ns] of decls) {
        const keyRe = new RegExp(`\\b${varName}\\(\\s*["']([A-Za-z0-9_.-]+)["']`, "g");
        for (const match of source.matchAll(keyRe)) {
          const fullKey = `${ns}.${match[1]}`;
          if (!frKeySet.has(fullKey) || !enKeySet.has(fullKey)) {
            missing.push(`${path.relative(process.cwd(), file)}: ${fullKey}`);
          }
        }
      }
    }

    expect(missing).toEqual([]);
  });
});
