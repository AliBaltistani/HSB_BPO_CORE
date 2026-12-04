import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import {
  getRoleHomeRoute,
  getRoleRouteSlug,
  getRoleRoutes,
  isValidRoleRouteSlug,
} from "@/config/routes";
import { getNavItemsForRole } from "@/config/nav.config";
import { ALL_PERMISSION_CODES, PERMISSIONS } from "@/config/permissionsRegistry";
import { resetEnvCacheForTest } from "@/config/env";
import { isTrustedMutationOrigin } from "@/server/http/api-guard";
import { toSafeLeadDto } from "@/server/mappers/lead.mapper";

describe("Role routes, permission nav filtering, CSRF origin guard & DTO masking", () => {
  it("resolves single login landing pages and role-prefixed routes per role", () => {
    expect(getRoleRouteSlug("ADMIN")).toBe("admin");
    expect(getRoleRouteSlug("MANAGER")).toBe("manager");
    expect(getRoleRouteSlug("AGENT")).toBe("agent");

    expect(isValidRoleRouteSlug("admin")).toBe(true);
    expect(isValidRoleRouteSlug("manager")).toBe(true);
    expect(isValidRoleRouteSlug("agent")).toBe(true);
    expect(isValidRoleRouteSlug("superadmin")).toBe(false);

    expect(getRoleHomeRoute("ADMIN")).toBe("/admin/dashboard");
    expect(getRoleHomeRoute("MANAGER")).toBe("/manager/dashboard");
    expect(getRoleHomeRoute("AGENT")).toBe("/agent/workbench");

    expect(getRoleRoutes("AGENT").workbench).toBe("/agent/workbench");
    expect(getRoleRoutes("ADMIN").users).toBe("/admin/users");
    expect(getRoleRoutes("MANAGER").leads).toBe("/manager/leads");
  });

  it("filters sidebar links strictly by granted permissions with role-prefixed hrefs", () => {
    const agentNav = getNavItemsForRole(
      "AGENT",
      new Set([
        PERMISSIONS.WORKBENCH_ACCESS,
        PERMISSIONS.LEADS_VIEW,
        PERMISSIONS.CALLBACKS_MANAGE,
        PERMISSIONS.APPOINTMENTS_MANAGE,
        PERMISSIONS.PIPELINE_VIEW,
      ])
    );

    expect(agentNav.every((i) => i.href.startsWith("/agent/"))).toBe(true);
    expect(agentNav.some((i) => i.key === "dashboard")).toBe(false);
    expect(agentNav.some((i) => i.key === "imports")).toBe(false);
    expect(agentNav.some((i) => i.key === "adminUsers")).toBe(false);
    expect(agentNav.some((i) => i.key === "workbench" && i.href === "/agent/workbench")).toBe(
      true
    );

    const adminNav = getNavItemsForRole("ADMIN", new Set(ALL_PERMISSION_CODES));
    expect(adminNav.every((i) => i.href.startsWith("/admin/"))).toBe(true);
    expect(adminNav.some((i) => i.key === "adminUsers" && i.href === "/admin/users")).toBe(
      true
    );
  });

  it("blocks cross-origin mutations and ignores spoofed X-Forwarded-Host when TRUST_PROXY=false", () => {
    const sameOriginReq = new NextRequest("http://localhost:3000/api/locale", {
      method: "POST",
      headers: {
        origin: "http://localhost:3000",
        host: "localhost:3000",
      },
    });
    expect(isTrustedMutationOrigin(sameOriginReq)).toBe(true);

    const spoofedReq = new NextRequest("http://localhost:3000/api/locale", {
      method: "POST",
      headers: {
        origin: "https://evil.example",
        "x-forwarded-host": "evil.example",
        "x-forwarded-proto": "https",
        host: "localhost:3000",
      },
    });
    expect(isTrustedMutationOrigin(spoofedReq)).toBe(false);

    const missingOriginReq = new NextRequest("http://localhost:3000/api/locale", {
      method: "POST",
    });
    expect(isTrustedMutationOrigin(missingOriginReq)).toBe(false);

    const prevTrust = process.env.TRUST_PROXY;
    try {
      process.env.TRUST_PROXY = "true";
      resetEnvCacheForTest();
      const proxiedReq = new NextRequest("http://127.0.0.1:3000/api/locale", {
        method: "POST",
        headers: {
          origin: "https://crm.hostinger-demo.com",
          host: "crm.hostinger-demo.com",
          "x-forwarded-proto": "https",
        },
      });
      expect(isTrustedMutationOrigin(proxiedReq)).toBe(true);
    } finally {
      process.env.TRUST_PROXY = prevTrust;
      resetEnvCacheForTest();
    }
  });

  it("strips phoneCiphertext/phoneHash cleanly in SafeLeadDto mapper", () => {
    const now = new Date("2026-12-03T10:00:00.000Z");
    const dirtyRow = {
      id: BigInt(10),
      publicId: "lead_abc123",
      companyName: "Test SARL",
      contactName: "Jean Dupont",
      contactRole: "Dirigeant",
      city: "Paris",
      postalCode: "75001",
      country: "FR",
      emailNormalized: "jean@exemple.test",
      phoneMasked: "+336******01",
      phoneState: "VALID" as const,
      phoneCiphertext: "v1:secret:tag:cipher",
      phoneHash: "abcdef1234567890",
      notesSummary: "Note interne",
      extra: { siret: "123" },
      callAttemptsCount: 1,
      lastWorkedAt: now,
      lastActivityAt: now,
      version: 1,
      createdAt: now,
      updatedAt: now,
      campaign: { id: BigInt(1), code: "CEE_B2B", name: "CEE B2B" },
      status: { code: "NEW", labelKey: "statuses.NEW", colorToken: "info" },
      stage: { code: "NEW", labelKey: "stages.NEW", colorToken: "info" },
      nextActionType: { code: "CALL_FIRST", labelKey: "nextActions.CALL_FIRST" },
      assignments: [
        { agent: { id: BigInt(3), fullName: "Karim Benali", agentCode: "1802" } },
      ],
      callbacks: [],
    };

    const dto = toSafeLeadDto(dirtyRow);
    const serialized = JSON.stringify(dto);
    expect(serialized).not.toContain("phoneCiphertext");
    expect(serialized).not.toContain("phoneHash");
    expect(serialized).not.toContain("v1:secret:tag:cipher");
    expect(dto.phoneMasked).toBe("+336******01");
    expect(dto.publicId).toBe("lead_abc123");
  });
});
