import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { checkHallAvailability, getCollections, stripMongoId } from "@/lib/db";
import type { HallCode } from "@/types";

export async function GET(request: Request) {
  const auth = await requireAuth();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const hall = searchParams.get("hall") as HallCode | null;
  const date = searchParams.get("date");
  const excludeBookingId = searchParams.get("excludeBookingId") || undefined;

  if (hall && date) {
    if (hall !== "NK1" && hall !== "NK2") {
      return NextResponse.json(
        { error: "Invalid hall selection." },
        { status: 400 }
      );
    }
    const result = await checkHallAvailability(hall, date, excludeBookingId);
    return NextResponse.json(result);
  }

  const cols = await getCollections();
  const activeBookings = (
    await cols.bookings
      .find({ bookingStatus: { $ne: "Cancelled" } })
      .toArray()
  ).map(stripMongoId);

  return NextResponse.json({
    NK1: activeBookings.filter((b) => b.hall === "NK1"),
    NK2: activeBookings.filter((b) => b.hall === "NK2"),
  });
}
