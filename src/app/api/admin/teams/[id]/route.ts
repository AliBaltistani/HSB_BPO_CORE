import { NextRequest, NextResponse } from "next/server";
import { PERMISSIONS } from "@/config/permissionsRegistry";
import { requireApiUser } from "@/server/auth/require-user";
import {
  extractRequestMetadataFromHeaders,
  hasJsonContentType,
  isTrustedMutationOrigin,
} from "@/server/http/api-guard";
import { updateAdminTeamService } from "@/server/services/admin.service";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isTrustedMutationOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }
  if (!hasJsonContentType(req)) {
    return NextResponse.json({ error: "Expected application/json" }, { status: 415 });
  }

  const { user, errorResponse } = await requireApiUser([PERMISSIONS.ADMIN_USERS]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const rawBody = await req.json().catch(() => null);
  const meta = extractRequestMetadataFromHeaders(req.headers);

  const res = await updateAdminTeamService(user.id, id, rawBody, meta);
  if (!res.ok) {
    return NextResponse.json(
      { code: res.code, error: res.message, ...(res.meta ? { meta: res.meta } : {}) },
      { status: res.status }
    );
  }

  return NextResponse.json({ ok: true });
}
