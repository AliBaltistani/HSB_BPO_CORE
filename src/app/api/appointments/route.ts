import { NextRequest, NextResponse } from "next/server";
import { PERMISSIONS } from "@/config/permissionsRegistry";
import { requireApiUser } from "@/server/auth/require-user";
import { listAppointmentsService } from "@/server/services/operations.service";

export async function GET(req: NextRequest) {
  const { user, errorResponse } = await requireApiUser([PERMISSIONS.APPOINTMENTS_MANAGE]);
  if (errorResponse) return errorResponse;

  const sp = req.nextUrl.searchParams;
  const result = await listAppointmentsService(user, {
    status: sp.get("status"),
    campaignId: sp.get("campaignId"),
    agentId: sp.get("agentId"),
    page: Number(sp.get("page") ?? "1") || 1,
  });

  return NextResponse.json(result);
}
