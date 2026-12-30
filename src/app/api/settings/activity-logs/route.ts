import { NextResponse } from "next/server";
import { requirePageAccess } from "@/lib/auth";
import { readDb } from "@/lib/db";

export async function GET() {
  const auth = await requirePageAccess("settings");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const db = await readDb();
  return NextResponse.json({ logs: db.activityLogs });
}
