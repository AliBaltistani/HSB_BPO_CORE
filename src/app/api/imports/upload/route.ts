import { NextRequest, NextResponse } from "next/server";
import { PERMISSIONS } from "@/config/permissionsRegistry";
import { requireApiUser } from "@/server/auth/require-user";
import { isTrustedMutationOrigin } from "@/server/http/api-guard";
import { uploadImportFileService } from "@/server/services/imports.service";

export async function POST(req: NextRequest) {
  if (!isTrustedMutationOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const ct = req.headers.get("content-type")?.toLowerCase() ?? "";
  if (!ct.includes("multipart/form-data")) {
    return NextResponse.json({ error: "Expected multipart/form-data" }, { status: 415 });
  }

  const { user, errorResponse } = await requireApiUser([PERMISSIONS.IMPORTS_EXECUTE]);
  if (errorResponse) return errorResponse;

  const formData = await req.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: "Invalid multipart payload" }, { status: 400 });
  }

  const fileEntry = formData.get("file");
  if (!fileEntry || typeof fileEntry === "string") {
    return NextResponse.json(
      { code: "MISSING_FILE", error: "Please attach a CSV or Excel (.xlsx) file." },
      { status: 400 }
    );
  }

  const campaignEntry = formData.get("campaignId");
  const campaignId = typeof campaignEntry === "string" ? campaignEntry.trim() || null : null;

  const arrayBuffer = await fileEntry.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const res = await uploadImportFileService(user, {
    filename: fileEntry.name || "import.csv",
    buffer,
    campaignId,
  });

  if (!res.ok) {
    return NextResponse.json(
      { code: res.code, error: res.message },
      { status: res.status }
    );
  }

  return NextResponse.json({ batch: res.batch }, { status: 201 });
}
