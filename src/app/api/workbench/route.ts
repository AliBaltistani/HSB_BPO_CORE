import { NextRequest, NextResponse } from "next/server";
import { PERMISSIONS } from "@/config/permissionsRegistry";
import { requireApiUser } from "@/server/auth/require-user";
import { loadAgentWorkbenchPayload } from "@/server/services/workbench.service";

export async function GET(req: NextRequest) {
  const { user, errorResponse } = await requireApiUser([PERMISSIONS.WORKBENCH_ACCESS]);
  if (errorResponse) return errorResponse;

  const sp = req.nextUrl.searchParams;
  const payload = await loadAgentWorkbenchPayload(user, {
    campaignId: sp.get("campaignId"),
    requestedLeadPublicId: sp.get("lead"),
    excludeLeadPublicId: sp.get("excludeLeadPublicId"),
  });

  return NextResponse.json(payload);
}
