import { NextRequest, NextResponse } from "next/server";
import { PERMISSIONS } from "@/config/permissionsRegistry";
import { requireApiUser } from "@/server/auth/require-user";
import { listScopedLeads } from "@/server/repositories/lead.repo";

export async function GET(req: NextRequest) {
  const { user, errorResponse } = await requireApiUser([
    PERMISSIONS.LEADS_VIEW,
    PERMISSIONS.LEADS_VIEW_TEAM,
    PERMISSIONS.LEADS_VIEW_ALL,
  ]);
  if (errorResponse) return errorResponse;

  const url = req.nextUrl;
  const page = Number(url.searchParams.get("page") ?? "1") || 1;
  const pageSize = Number(url.searchParams.get("pageSize") ?? "25") || 25;

  const result = await listScopedLeads(user, { page, pageSize });
  return NextResponse.json(result);
}
