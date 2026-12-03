import { NextRequest, NextResponse } from "next/server";
import { ROUTES } from "@/config/routes";
import { isTrustedMutationOrigin } from "@/server/http/api-guard";

const ROLE_PREFIXES = ["/admin", "/manager", "/agent"];

function hasSessionCookie(req: NextRequest): boolean {
  return Boolean(
    req.cookies.get("authjs.session-token")?.value ||
      req.cookies.get("__Secure-authjs.session-token")?.value
  );
}

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Enforce strict same-origin CSRF checks on all mutating API endpoints
  if (pathname.startsWith("/api/")) {
    const method = req.method.toUpperCase();
    if (
      method !== "GET" &&
      method !== "HEAD" &&
      method !== "OPTIONS" &&
      !isTrustedMutationOrigin(req)
    ) {
      return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    }
  }

  // Fast boundary redirect when no session cookie exists for protected role routes
  const isProtectedRolePath = ROLE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  if (isProtectedRolePath && !hasSessionCookie(req)) {
    const loginUrl = req.nextUrl.clone();
    loginUrl.pathname = ROUTES.login;
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
