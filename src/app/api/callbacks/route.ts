import { NextRequest, NextResponse } from "next/server";
import { PERMISSIONS } from "@/config/permissionsRegistry";
import { requireApiUser } from "@/server/auth/require-user";
import { listCallbacksService } from "@/server/services/operations.service";

export async function GET(req: NextRequest) {
  const { user, errorResponse } = await requireApiUser([PERMISSIONS.CALLBACKS_MANAGE]);
  if (errorResponse) return errorResponse;

  const sp = req.nextUrl.searchParams;
  const result = await listCallbacksService(user, {
    bucket: sp.get("bucket"),
    campaignId: sp.get("campaignId"),
    agentId: sp.get("agentId"),
    page: Number(sp.get("page") ?? "1") || 1,
  });

  return NextResponse.json(result);
}
