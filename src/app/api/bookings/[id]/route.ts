import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import {
  appendActivityLog,
  checkHallAvailability,
  getCollections,
  recalculateBookingPayments,
  stripMongoId,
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
  const cols = await getCollections();
  const booking = await cols.bookings.findOne({ id });
  if (!booking) {
    return NextResponse.json({ error: "Booking not found." }, { status: 404 });
  }

  const [customer, payments] = await Promise.all([
    cols.customers.findOne({ id: booking.customerId }),
    cols.payments.find({ bookingId: booking.id }).toArray(),
  ]);

  return NextResponse.json({
    booking: stripMongoId(booking),
    customer: customer ? stripMongoId(customer) : null,
    payments: payments.map(stripMongoId),
  });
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

    const cols = await getCollections();
    const booking = await cols.bookings.findOne({ id });
    if (!booking) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }

    const nextHall = body.hall ?? booking.hall;
    const nextDate = body.eventDate ?? booking.eventDate;
    const nextStatus = body.bookingStatus ?? booking.bookingStatus;

    if (nextStatus !== "Cancelled") {
      const avail = await checkHallAvailability(nextHall, nextDate, booking.id);
      if (!avail.available) {
        return NextResponse.json(
          {
            error: `${nextHall} is already ${avail.status} on ${nextDate}. Overlapping bookings are not permitted.`,
          },
          { status: 409 }
        );
      }
    }

    const updates: Record<string, unknown> = {
      updatedAt: new Date().toISOString(),
    };
    if (body.eventName !== undefined) updates.eventName = body.eventName.trim();
    if (body.eventType !== undefined) updates.eventType = body.eventType;
    if (body.hall !== undefined) updates.hall = body.hall;
    if (body.eventDate !== undefined) updates.eventDate = body.eventDate;
    if (body.eventTime !== undefined) updates.eventTime = body.eventTime;
    if (body.guestCount !== undefined)
      updates.guestCount = Number(body.guestCount);
    if (body.contactInfo !== undefined)
      updates.contactInfo = body.contactInfo.trim();
    if (body.specialRequirements !== undefined)
      updates.specialRequirements = body.specialRequirements;
    if (body.eventDetails !== undefined) {
      const cleaned: Record<string, string> = {};
      for (const [k, v] of Object.entries(body.eventDetails)) {
        const trimmed = typeof v === "string" ? v.trim() : "";
        if (trimmed) cleaned[k] = trimmed;
      }
      updates.eventDetails = cleaned;
    }
    if (body.bookingStatus !== undefined)
      updates.bookingStatus = body.bookingStatus;
    if (body.totalAmount !== undefined) {
      const amount = Number(body.totalAmount);
      if (Number.isNaN(amount) || amount <= 0) {
        return NextResponse.json(
          { error: "Total booking amount must be greater than zero." },
          { status: 400 }
        );
      }
      updates.totalAmount = amount;
    }

    await cols.bookings.updateOne({ id: booking.id }, { $set: updates });
    const updatedBooking = await recalculateBookingPayments(booking.id);

    await appendActivityLog(
      auth.user,
      "Bookings",
      body.bookingStatus === "Cancelled"
        ? "BOOKING_CANCELLED"
        : "BOOKING_UPDATED",
      `Updated booking ${booking.id} (Status: ${nextStatus}, Hall: ${nextHall}, Date: ${nextDate})`,
      booking.id
    );

    return NextResponse.json({ booking: updatedBooking });
  } catch (err) {
    console.error("Update booking error:", err);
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
  const cols = await getCollections();
  const existing = await cols.bookings.findOne({ id });
  if (!existing) {
    return NextResponse.json({ error: "Booking not found." }, { status: 404 });
  }

  await Promise.all([
    cols.bookings.deleteOne({ id }),
    cols.payments.deleteMany({ bookingId: id }),
  ]);

  await appendActivityLog(
    auth.user,
    "Bookings",
    "BOOKING_DELETED",
    `Deleted booking ${existing.id} (${existing.customerName})`,
    existing.id
  );

  return NextResponse.json({ success: true });
}
