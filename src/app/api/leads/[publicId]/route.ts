import { NextRequest, NextResponse } from "next/server";
import { PERMISSIONS } from "@/config/permissionsRegistry";
import { requireApiUser } from "@/server/auth/require-user";
import { getLeadDetailService } from "@/server/services/leads.service";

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
