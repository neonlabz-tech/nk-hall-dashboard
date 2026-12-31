import { NextResponse } from "next/server";
import { requireAuth, requirePageAccess } from "@/lib/auth";
import { appendActivityLog, getCollections, stripMongoId } from "@/lib/db";
import type { EventCategoryConfig } from "@/types";

export async function GET() {
  const auth = await requireAuth();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const cols = await getCollections();
  const configs = await cols.eventConfigs.find({}).toArray();
  return NextResponse.json({ eventConfigs: configs.map(stripMongoId) });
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

    const cols = await getCollections();
    const existing = await cols.eventConfigs.findOne({ id: body.config.id });
    if (!existing) {
      return NextResponse.json(
        { error: "Event category not found." },
        { status: 404 }
      );
    }

    const cleanConfig = stripMongoId(body.config);
    await cols.eventConfigs.replaceOne({ id: cleanConfig.id }, cleanConfig);

    await appendActivityLog(
      auth.user,
      "Settings",
      "EVENT_CONFIG_UPDATED",
      `Updated Tamil form configuration for ${cleanConfig.eventType}`,
      cleanConfig.id
    );

    return NextResponse.json({ eventConfig: cleanConfig });
  } catch {
    return NextResponse.json(
      { error: "Failed to update event configuration." },
      { status: 500 }
    );
  }
}
