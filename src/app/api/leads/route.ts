import { NextRequest, NextResponse } from "next/server";
import { PERMISSIONS } from "@/config/permissionsRegistry";
import { requireApiUser } from "@/server/auth/require-user";
import {
  extractRequestMetadataFromHeaders,
  hasJsonContentType,
  isTrustedMutationOrigin,
} from "@/server/http/api-guard";
import {
  createLeadService,
  listLeadsQueueService,
  type LeadsQueryParams,
} from "@/server/services/leads.service";

export function parseLeadsSearchParams(sp: URLSearchParams): LeadsQueryParams {
  return {
    search: sp.get("search"),
    statusCode: sp.get("status"),
    campaignId: sp.get("campaignId"),
    agentId: sp.get("agentId"),
    nextActionCode: sp.get("nextAction"),
    callbackDate: sp.get("callbackDate"),
    callbackFrom: sp.get("callbackFrom"),
    callbackTo: sp.get("callbackTo"),
    sort: sp.get("sort"),
    page: Number(sp.get("page") ?? "1") || 1,
    pageSize: sp.get("pageSize") ? Number(sp.get("pageSize")) || undefined : undefined,
  };
}

export async function GET(req: NextRequest) {
  const { user, errorResponse } = await requireApiUser([
    PERMISSIONS.LEADS_VIEW,
    PERMISSIONS.LEADS_VIEW_TEAM,
    PERMISSIONS.LEADS_VIEW_ALL,
  ]);
  if (errorResponse) return errorResponse;

  const params = parseLeadsSearchParams(req.nextUrl.searchParams);
  const data = await listLeadsQueueService(user, params);
  return NextResponse.json(data);
}

export async function POST(req: NextRequest) {
  if (!isTrustedMutationOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }
  if (!hasJsonContentType(req)) {
    return NextResponse.json({ error: "Expected application/json" }, { status: 415 });
  }

  // Only authorized team/admin managers with assignment/create authority add leads
  const { user, errorResponse } = await requireApiUser([PERMISSIONS.LEADS_ASSIGN]);
  if (errorResponse) return errorResponse;

  const rawBody = await req.json().catch(() => null);
  const meta = extractRequestMetadataFromHeaders(req.headers);

  const result = await createLeadService(user, rawBody, meta);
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

  return NextResponse.json({ lead: result.lead }, { status: 201 });
}
