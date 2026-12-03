import { NextRequest, NextResponse } from "next/server";
import { PERMISSIONS } from "@/config/permissionsRegistry";
import { requireApiUser } from "@/server/auth/require-user";
import { isTrustedMutationOrigin } from "@/server/http/api-guard";
import { revertImportBatchService } from "@/server/services/imports.service";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isTrustedMutationOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const { user, errorResponse } = await requireApiUser([PERMISSIONS.IMPORTS_REVERT]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const res = await revertImportBatchService(user, id);

  if (!res.ok) {
    return NextResponse.json(
      {
        code: res.code,
        error: res.message,
        ...("meta" in res && res.meta ? { meta: res.meta } : {}),
      },
      { status: res.status }
    );
  }

  return NextResponse.json({ archivedCount: res.archivedCount, batch: res.batch });
}
