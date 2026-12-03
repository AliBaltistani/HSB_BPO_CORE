import { NextRequest, NextResponse } from "next/server";
import { PERMISSIONS } from "@/config/permissionsRegistry";
import { requireApiUser } from "@/server/auth/require-user";
import { extractRequestMetadataFromHeaders } from "@/server/http/api-guard";
import { exportMaskedLeadsCsvService } from "@/server/services/leads.service";
import { parseLeadsSearchParams } from "@/app/api/leads/route";

export async function GET(req: NextRequest) {
  const { user, errorResponse } = await requireApiUser([PERMISSIONS.LEADS_EXPORT_MASKED]);
  if (errorResponse) return errorResponse;

  const params = parseLeadsSearchParams(req.nextUrl.searchParams);
  const meta = extractRequestMetadataFromHeaders(req.headers);
  const csv = await exportMaskedLeadsCsvService(user, params, meta);

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="hsb-leads-masked.csv"',
      "Cache-Control": "no-store",
    },
  });
}
