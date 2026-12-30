import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import {
  appendActivityLog,
  readDb,
  recalculateBookingPayments,
  writeDb,
} from "@/lib/db";
import type { PaymentMethod, PaymentType } from "@/types";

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
  const payment = db.payments.find((p) => p.id === id);
  if (!payment) {
    return NextResponse.json({ error: "Payment not found." }, { status: 404 });
  }

  const booking = db.bookings.find((b) => b.id === payment.bookingId) || null;
  return NextResponse.json({ payment, booking });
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
      paymentAmount?: number;
      paymentType?: PaymentType;
      paymentMethod?: PaymentMethod;
      paymentDate?: string;
      notes?: string;
      authorizedAdjustment?: boolean;
    };

    const db = await readDb();
    const payment = db.payments.find((p) => p.id === id);
    if (!payment) {
      return NextResponse.json({ error: "Payment not found." }, { status: 404 });
    }

    const booking = db.bookings.find((b) => b.id === payment.bookingId);
    if (!booking) {
      return NextResponse.json(
        { error: "Associated booking not found." },
        { status: 404 }
      );
    }

    const additionalAmount =
      body.paymentAmount !== undefined ? Number(body.paymentAmount) : 0;
    if (Number.isNaN(additionalAmount) || additionalAmount < 0) {
      return NextResponse.json(
        { error: "Additional payment amount cannot be negative." },
        { status: 400 }
      );
    }

    const canAdjust =
      body.authorizedAdjustment && auth.user.role === "super_admin";

    if (additionalAmount > booking.remainingBalance && !canAdjust) {
      return NextResponse.json(
        {
          error: `Additional payment (LKR ${additionalAmount.toLocaleString()}) exceeds remaining balance (LKR ${booking.remainingBalance.toLocaleString()}). Only a Super Admin can authorize an over-balance adjustment.`,
        },
        { status: 400 }
      );
    }

    payment.paymentAmount += additionalAmount;
    if (body.paymentType) payment.paymentType = body.paymentType;
    if (body.paymentMethod) payment.paymentMethod = body.paymentMethod;
    if (body.paymentDate) payment.paymentDate = body.paymentDate;
    if (body.notes !== undefined) payment.notes = body.notes.trim();
    payment.authorizedAdjustment = Boolean(canAdjust);
    payment.updatedAt = new Date().toISOString();

    const updatedBooking = recalculateBookingPayments(db, booking.id);
    appendActivityLog(
      db,
      auth.user,
      "Payments",
      "PAYMENT_UPDATED",
      additionalAmount > 0
        ? `Added LKR ${additionalAmount.toLocaleString()} to payment ${payment.id} (total LKR ${payment.paymentAmount.toLocaleString()}) for ${booking.id}`
        : `Updated payment ${payment.id} details for ${booking.id}`,
      payment.id
    );
    await writeDb(db);

    return NextResponse.json({ payment, booking: updatedBooking });
  } catch {
    return NextResponse.json(
      { error: "Failed to update payment." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(["super_admin", "admin_owner"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const db = await readDb();
  const index = db.payments.findIndex((p) => p.id === id);
  if (index === -1) {
    return NextResponse.json({ error: "Payment not found." }, { status: 404 });
  }

  const [removed] = db.payments.splice(index, 1);
  const updatedBooking = recalculateBookingPayments(db, removed.bookingId);

  appendActivityLog(
    db,
    auth.user,
    "Payments",
    "PAYMENT_DELETED",
    `Deleted payment ${removed.id} (LKR ${removed.paymentAmount.toLocaleString()}) from ${removed.bookingId}`,
    removed.id
  );
  await writeDb(db);

  return NextResponse.json({ success: true, booking: updatedBooking });
}
