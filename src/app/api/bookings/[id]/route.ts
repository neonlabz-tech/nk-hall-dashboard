import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import {
  appendActivityLog,
  checkHallAvailability,
  readDb,
  recalculateBookingPayments,
  writeDb,
} from "@/lib/db";
import type { BookingStatus, EventTypeKey, HallCode } from "@/types";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const db = await readDb();
  const booking = db.bookings.find((b) => b.id === id);
  if (!booking) {
    return NextResponse.json({ error: "Booking not found." }, { status: 404 });
  }

  const customer = db.customers.find((c) => c.id === booking.customerId) || null;
  const payments = db.payments.filter((p) => p.bookingId === booking.id);

  return NextResponse.json({ booking, customer, payments });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(["super_admin", "admin_owner"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const { id } = await context.params;
    const body = (await request.json()) as {
      eventName?: string;
      eventType?: EventTypeKey;
      hall?: HallCode;
      eventDate?: string;
      eventTime?: string;
      guestCount?: number;
      contactInfo?: string;
      specialRequirements?: string;
      eventDetails?: Record<string, string>;
      totalAmount?: number;
      bookingStatus?: BookingStatus;
    };

    const db = await readDb();
    const booking = db.bookings.find((b) => b.id === id);
    if (!booking) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }

    const nextHall = body.hall ?? booking.hall;
    const nextDate = body.eventDate ?? booking.eventDate;
    const nextStatus = body.bookingStatus ?? booking.bookingStatus;

    // If booking will remain active (non-cancelled), verify no overlap on target hall/date
    if (nextStatus !== "Cancelled") {
      const avail = checkHallAvailability(db, nextHall, nextDate, booking.id);
      if (!avail.available) {
        return NextResponse.json(
          {
            error: `${nextHall} is already ${avail.status} on ${nextDate}. Overlapping bookings are not permitted.`,
          },
          { status: 409 }
        );
      }
    }

    if (body.eventName !== undefined) booking.eventName = body.eventName.trim();
    if (body.eventType !== undefined) booking.eventType = body.eventType;
    if (body.hall !== undefined) booking.hall = body.hall;
    if (body.eventDate !== undefined) booking.eventDate = body.eventDate;
    if (body.eventTime !== undefined) booking.eventTime = body.eventTime;
    if (body.guestCount !== undefined) booking.guestCount = Number(body.guestCount);
    if (body.contactInfo !== undefined) booking.contactInfo = body.contactInfo.trim();
    if (body.specialRequirements !== undefined)
      booking.specialRequirements = body.specialRequirements;
    if (body.eventDetails !== undefined) booking.eventDetails = body.eventDetails;
    if (body.bookingStatus !== undefined) booking.bookingStatus = body.bookingStatus;
    if (body.totalAmount !== undefined) {
      const amount = Number(body.totalAmount);
      if (Number.isNaN(amount) || amount <= 0) {
        return NextResponse.json(
          { error: "Total booking amount must be greater than zero." },
          { status: 400 }
        );
      }
      booking.totalAmount = amount;
    }

    recalculateBookingPayments(db, booking.id);

    appendActivityLog(
      db,
      auth.user,
      "Bookings",
      body.bookingStatus === "Cancelled" ? "BOOKING_CANCELLED" : "BOOKING_UPDATED",
      `Updated booking ${booking.id} (Status: ${booking.bookingStatus}, Hall: ${booking.hall}, Date: ${booking.eventDate})`,
      booking.id
    );
    await writeDb(db);

    return NextResponse.json({ booking });
  } catch {
    return NextResponse.json(
      { error: "Failed to update booking." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const db = await readDb();
  const idx = db.bookings.findIndex((b) => b.id === id);
  if (idx === -1) {
    return NextResponse.json({ error: "Booking not found." }, { status: 404 });
  }

  const [removed] = db.bookings.splice(idx, 1);
  db.payments = db.payments.filter((p) => p.bookingId !== id);

  appendActivityLog(
    db,
    auth.user,
    "Bookings",
    "BOOKING_DELETED",
    `Deleted booking ${removed.id} (${removed.customerName})`,
    removed.id
  );
  await writeDb(db);

  return NextResponse.json({ success: true });
}
