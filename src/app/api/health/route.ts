import { NextResponse } from "next/server";
import { getSystemHealth } from "@/server/services/health.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const health = await getSystemHealth();
  const statusCode = health.database === "error" ? 503 : 200;
  return NextResponse.json(health, { status: statusCode });
}
