import { NextResponse } from "next/server";
import { PERMISSIONS } from "@/config/permissionsRegistry";
import { requireApiUser } from "@/server/auth/require-user";
import { getImportsWorkspaceService } from "@/server/services/imports.service";

export async function GET() {
  const { user, errorResponse } = await requireApiUser([PERMISSIONS.IMPORTS_EXECUTE]);
  if (errorResponse) return errorResponse;

  const data = await getImportsWorkspaceService(user);
  return NextResponse.json(data);
}
