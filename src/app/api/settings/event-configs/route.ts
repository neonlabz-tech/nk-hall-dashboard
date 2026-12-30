import { NextResponse } from "next/server";
import { requireAuth, requirePageAccess } from "@/lib/auth";
import { appendActivityLog, readDb, writeDb } from "@/lib/db";
import type { EventCategoryConfig } from "@/types";

export async function GET() {
  const auth = await requireAuth();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const db = await readDb();
  return NextResponse.json({ eventConfigs: db.eventConfigs });
}

export async function PATCH(request: Request) {
  const auth = await requirePageAccess("settings");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = (await request.json()) as { config?: EventCategoryConfig };
    if (!body.config?.id) {
      return NextResponse.json(
        { error: "Event configuration payload is required." },
        { status: 400 }
      );
    }

    const db = await readDb();
    const idx = db.eventConfigs.findIndex((c) => c.id === body.config!.id);
    if (idx === -1) {
      return NextResponse.json(
        { error: "Event category not found." },
        { status: 404 }
      );
    }

    db.eventConfigs[idx] = body.config;
    appendActivityLog(
      db,
      auth.user,
      "Settings",
      "EVENT_CONFIG_UPDATED",
      `Updated Tamil form configuration for ${body.config.eventType}`,
      body.config.id
    );
    await writeDb(db);

    return NextResponse.json({ eventConfig: db.eventConfigs[idx] });
  } catch {
    return NextResponse.json(
      { error: "Failed to update event configuration." },
      { status: 500 }
    );
  }
}
