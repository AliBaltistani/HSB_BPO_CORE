import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { LOCALE_COOKIE_NAME, SUPPORTED_LOCALES } from "@/i18n/request";
import { getEnv } from "@/config/env";
import { isTrustedMutationOrigin } from "@/server/http/api-guard";

const localePayloadSchema = z.object({
  locale: z.enum(SUPPORTED_LOCALES),
});

export async function POST(req: NextRequest) {
  if (!isTrustedMutationOrigin(req)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = localePayloadSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Unsupported locale" }, { status: 400 });
  }

  const env = getEnv();
  const response = NextResponse.json({ locale: parsed.data.locale });
  response.cookies.set(LOCALE_COOKIE_NAME, parsed.data.locale, {
    httpOnly: false,
    sameSite: "lax",
    secure: env.NODE_ENV === "production" && env.APP_BASE_URL.startsWith("https://"),
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });

  return response;
}
