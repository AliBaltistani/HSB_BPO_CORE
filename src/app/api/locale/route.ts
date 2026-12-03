import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { LOCALE_COOKIE_NAME, SUPPORTED_LOCALES } from "@/i18n/request";
import { getEnv } from "@/config/env";

const localePayloadSchema = z.object({
  locale: z.enum(SUPPORTED_LOCALES),
});

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = localePayloadSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Unsupported locale" }, { status: 400 });
  }

  const response = NextResponse.json({ locale: parsed.data.locale });
  response.cookies.set(LOCALE_COOKIE_NAME, parsed.data.locale, {
    httpOnly: false,
    sameSite: "lax",
    secure: getEnv().NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });

  return response;
}
