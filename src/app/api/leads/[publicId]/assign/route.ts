import { NextRequest, NextResponse } from "next/server";
import { PERMISSIONS } from "@/config/permissionsRegistry";
import { requireApiUser } from "@/server/auth/require-user";
import {
  extractRequestMetadataFromHeaders,
  hasJsonContentType,
  isTrustedMutationOrigin,
} from "@/server/http/api-guard";
import { assignSingleLeadService } from "@/server/services/leads.service";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ publicId: string }> }
) {
  if (!isTrustedMutationOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }
  if (!hasJsonContentType(req)) {
    return NextResponse.json({ error: "Expected application/json" }, { status: 415 });
  }

  const { user, errorResponse } = await requireApiUser([PERMISSIONS.LEADS_ASSIGN]);
  if (errorResponse) return errorResponse;

  const { publicId } = await context.params;
  const rawBody = await req.json().catch(() => null);
  const meta = extractRequestMetadataFromHeaders(req.headers);

  const res = await assignSingleLeadService(user, publicId, rawBody, meta);
  if (!res.ok) {
    return NextResponse.json({ code: res.code, error: res.message }, { status: res.status });
  }

  return NextResponse.json({ updatedCount: res.updatedCount });
}
