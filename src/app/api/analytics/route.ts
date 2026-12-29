import { NextResponse } from "next/server";
import { buildAnalyticsData } from "@/lib/analytics-service";
import { requireAuth } from "@/lib/auth";

export async function GET(request: Request) {
  const auth = await requireAuth();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const range = searchParams.get("range") || "this_year";
  const start = searchParams.get("start") || undefined;
  const end = searchParams.get("end") || undefined;

  const payload = await buildAnalyticsData(auth.user.role, range, start, end);
  return NextResponse.json(payload);
}
