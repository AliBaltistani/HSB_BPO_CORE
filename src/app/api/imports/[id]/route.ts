import { NextRequest, NextResponse } from "next/server";
import { PERMISSIONS } from "@/config/permissionsRegistry";
import { requireApiUser } from "@/server/auth/require-user";
import { getImportBatchDetailService } from "@/server/services/imports.service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireApiUser([PERMISSIONS.IMPORTS_EXECUTE]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const batch = await getImportBatchDetailService(user, id);
  if (!batch) {
    return NextResponse.json({ error: "Import batch not found" }, { status: 404 });
  }

  return NextResponse.json({ batch });
}
