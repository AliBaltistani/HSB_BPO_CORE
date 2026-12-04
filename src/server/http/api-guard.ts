import type { NextRequest } from "next/server";
import { getEnv } from "@/config/env";

export interface ClientRequestMetadata {
  ipAddress: string | null;
  userAgent: string | null;
}

export function extractRequestMetadataFromHeaders(headerSource: {
  get(name: string): string | null;
}): ClientRequestMetadata {
  const env = getEnv();
  const forwardedFor = env.TRUST_PROXY ? headerSource.get("x-forwarded-for") : null;
  const firstHop = forwardedFor?.split(",")[0]?.trim();
  const realIp = env.TRUST_PROXY ? headerSource.get("x-real-ip")?.trim() : null;

  return {
    ipAddress: firstHop || realIp || "local",
    userAgent: headerSource.get("user-agent")?.slice(0, 250) ?? null,
  };
}

function parseOrigin(urlValue: string | null | undefined): string | null {
  if (!urlValue) return null;
  try {
    return new URL(urlValue).origin;
  } catch {
    return null;
  }
}

/**
 * Validates same-origin CSRF protection for mutating API endpoints.
 * Strictly ignores spoofable X-Forwarded-Host headers unless TRUST_PROXY=true.
 */
export function isTrustedMutationOrigin(req: NextRequest): boolean {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return true;
  }

  const env = getEnv();
  const allowedOrigins = new Set<string>();
  const registerAllowedBase = (candidateUrl: string | undefined) => {
    const origin = parseOrigin(candidateUrl);
    if (!origin) return;
    allowedOrigins.add(origin);
    try {
      const parsedConfigured = new URL(origin);
      if (parsedConfigured.protocol === "http:") {
        if (parsedConfigured.hostname === "localhost") {
          allowedOrigins.add(
            `http://127.0.0.1${parsedConfigured.port ? `:${parsedConfigured.port}` : ""}`
          );
        } else if (parsedConfigured.hostname === "127.0.0.1") {
          allowedOrigins.add(
            `http://localhost${parsedConfigured.port ? `:${parsedConfigured.port}` : ""}`
          );
        }
      }
    } catch {
      // Ignore invalid URL
    }
  };

  registerAllowedBase(env.APP_BASE_URL);
  registerAllowedBase(env.AUTH_URL);

  // Only examine request host header when TRUST_PROXY=true or local non-production dev
  if (env.TRUST_PROXY) {
    const forwardedProto =
      req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
    const forwardedHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const directHost = req.headers.get("host")?.trim();
    for (const candidateHost of [forwardedHost, directHost]) {
      if (!candidateHost) continue;
      const origin = parseOrigin(`${forwardedProto}://${candidateHost}`);
      if (origin) allowedOrigins.add(origin);
    }
  } else if (env.NODE_ENV !== "production") {
    const directHost = req.headers.get("host")?.trim();
    if (directHost) {
      const origin = parseOrigin(`http://${directHost}`);
      if (origin) allowedOrigins.add(origin);
    }
  }

  const originHeader = parseOrigin(req.headers.get("origin"));
  if (originHeader) {
    return allowedOrigins.has(originHeader);
  }

  const refererOrigin = parseOrigin(req.headers.get("referer"));
  if (refererOrigin) {
    return allowedOrigins.has(refererOrigin);
  }

  // Direct API clients outside browser same-site requests are denied in browser CSRF guard
  return false;
}

export function hasJsonContentType(req: NextRequest): boolean {
  const ct = req.headers.get("content-type")?.toLowerCase() ?? "";
  return ct.includes("application/json");
}
