import { NextRequest, NextResponse } from "next/server";
import { PERMISSIONS } from "@/config/permissionsRegistry";
import { requireApiUser } from "@/server/auth/require-user";
import { hasJsonContentType, isTrustedMutationOrigin } from "@/server/http/api-guard";
import { commitImportBatchService } from "@/server/services/imports.service";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isTrustedMutationOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }
  if (!hasJsonContentType(req)) {
    return NextResponse.json({ error: "Expected application/json" }, { status: 415 });
  }

  const { user, errorResponse } = await requireApiUser([PERMISSIONS.IMPORTS_EXECUTE]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const rawBody = await req.json().catch(() => null);
  const res = await commitImportBatchService(user, id, rawBody);

  if (!res.ok) {
    return NextResponse.json({ code: res.code, error: res.message }, { status: res.status });
  }

  return NextResponse.json({
    importedCount: res.importedCount,
    skippedDuplicatesCount: res.skippedDuplicatesCount,
    batch: res.batch,
  });
}
