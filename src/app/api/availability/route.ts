import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { checkHallAvailability, readDb } from "@/lib/db";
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

  const db = await readDb();

  if (hall && date) {
    if (hall !== "NK1" && hall !== "NK2") {
      return NextResponse.json({ error: "Invalid hall selection." }, { status: 400 });
    }
    const result = checkHallAvailability(db, hall, date, excludeBookingId);
    return NextResponse.json(result);
  }

  // Return calendar map for both NK1 and NK2 (non-cancelled bookings)
  const activeBookings = db.bookings.filter((b) => b.bookingStatus !== "Cancelled");
  const nk1 = activeBookings.filter((b) => b.hall === "NK1");
  const nk2 = activeBookings.filter((b) => b.hall === "NK2");

  return NextResponse.json({
    NK1: nk1,
    NK2: nk2,
  });
}
