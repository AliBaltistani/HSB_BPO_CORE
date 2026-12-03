import { NextRequest, NextResponse } from "next/server";
import { PERMISSIONS } from "@/config/permissionsRegistry";
import { requireApiUser } from "@/server/auth/require-user";
import { listHistoryService } from "@/server/services/operations.service";

export async function GET(req: NextRequest) {
  const { user, errorResponse } = await requireApiUser([
    PERMISSIONS.LEADS_VIEW,
    PERMISSIONS.LEADS_VIEW_TEAM,
    PERMISSIONS.LEADS_VIEW_ALL,
  ]);
  if (errorResponse) return errorResponse;

  const sp = req.nextUrl.searchParams;
  const result = await listHistoryService(user, {
    search: sp.get("search"),
    activityType: sp.get("activityType"),
    campaignId: sp.get("campaignId"),
    actorId: sp.get("actorId"),
    page: Number(sp.get("page") ?? "1") || 1,
  });

  return NextResponse.json(result);
}
