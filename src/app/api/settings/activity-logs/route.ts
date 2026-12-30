import { NextResponse } from "next/server";
import { requirePageAccess } from "@/lib/auth";
import { getCollections, stripMongoId } from "@/lib/db";

export async function GET() {
  const auth = await requirePageAccess("settings");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const cols = await getCollections();
  const logs = await cols.activityLogs
    .find({})
    .sort({ timestamp: -1 })
    .limit(250)
    .toArray();
  return NextResponse.json({ logs: logs.map(stripMongoId) });
}
