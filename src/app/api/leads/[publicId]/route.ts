import { NextRequest, NextResponse } from "next/server";
import { PERMISSIONS } from "@/config/permissionsRegistry";
import { requireApiUser } from "@/server/auth/require-user";
import {
  extractRequestMetadataFromHeaders,
  hasJsonContentType,
  isTrustedMutationOrigin,
} from "@/server/http/api-guard";
import {
  archiveLeadsService,
  getLeadDetailService,
  updateLeadService,
} from "@/server/services/leads.service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ publicId: string }> }
) {
  const { user, errorResponse } = await requireApiUser([
    PERMISSIONS.LEADS_VIEW,
    PERMISSIONS.LEADS_VIEW_TEAM,
    PERMISSIONS.LEADS_VIEW_ALL,
  ]);
  if (errorResponse) return errorResponse;

  const { publicId } = await context.params;
  const lead = await getLeadDetailService(user, publicId);

  if (!lead) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({ lead });
}

export async function PATCH(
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

  const result = await updateLeadService(user, publicId, rawBody, meta);
  if (!result.ok) {
    return NextResponse.json(
      {
        code: result.code,
        error: result.message,
        ...("matches" in result ? { matches: result.matches } : {}),
      },
      { status: result.status }
    );
  }

  return NextResponse.json({ lead: result.lead });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ publicId: string }> }
) {
  if (!isTrustedMutationOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const { user, errorResponse } = await requireApiUser([PERMISSIONS.LEADS_ASSIGN]);
  if (errorResponse) return errorResponse;

  const { publicId } = await context.params;
  const rawBody = await req.json().catch(() => null);
  const reason =
    rawBody && typeof rawBody === "object" && "reason" in rawBody
      ? String((rawBody as { reason?: unknown }).reason ?? "")
      : null;
  const meta = extractRequestMetadataFromHeaders(req.headers);

  const result = await archiveLeadsService(user, { publicIds: [publicId], reason }, meta);
  if (!result.ok) {
    return NextResponse.json(
      { code: result.code, error: result.message },
      { status: result.status }
    );
  }

  return NextResponse.json({ archivedCount: result.archivedCount });
}
