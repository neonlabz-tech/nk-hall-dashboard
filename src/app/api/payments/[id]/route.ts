import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import {
  appendActivityLog,
  getCollections,
  recalculateBookingPayments,
  stripMongoId,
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
  const cols = await getCollections();
  const payment = await cols.payments.findOne({ id });
  if (!payment) {
    return NextResponse.json({ error: "Payment not found." }, { status: 404 });
  }

  const booking = await cols.bookings.findOne({ id: payment.bookingId });
  return NextResponse.json({
    payment: stripMongoId(payment),
    booking: booking ? stripMongoId(booking) : null,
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
      paymentAmount?: number;
      paymentType?: PaymentType;
      paymentMethod?: PaymentMethod;
      paymentDate?: string;
      notes?: string;
      authorizedAdjustment?: boolean;
    };

    const cols = await getCollections();
    const payment = await cols.payments.findOne({ id });
    if (!payment) {
      return NextResponse.json(
        { error: "Payment record not found." },
        { status: 404 }
      );
    }

    const booking = await cols.bookings.findOne({ id: payment.bookingId });
    if (!booking) {
      return NextResponse.json(
        { error: "Linked booking not found." },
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

    const updates: Record<string, unknown> = {
      paymentAmount: payment.paymentAmount + additionalAmount,
      authorizedAdjustment: Boolean(canAdjust),
      updatedAt: new Date().toISOString(),
    };
    if (body.paymentType) updates.paymentType = body.paymentType;
    if (body.paymentMethod) updates.paymentMethod = body.paymentMethod;
    if (body.paymentDate) updates.paymentDate = body.paymentDate;
    if (body.notes !== undefined) updates.notes = body.notes.trim();

    await cols.payments.updateOne({ id }, { $set: updates });
    const updatedPayment = await cols.payments.findOne({ id });
    const updatedBooking = await recalculateBookingPayments(booking.id);

    await appendActivityLog(
      auth.user,
      "Payments",
      "PAYMENT_UPDATED",
      additionalAmount > 0
        ? `Added LKR ${additionalAmount.toLocaleString()} to payment ${id} (total LKR ${(updatedPayment?.paymentAmount ?? 0).toLocaleString()}) for ${booking.id}`
        : `Updated payment ${id} details for ${booking.id}`,
      id
    );

    return NextResponse.json({
      payment: updatedPayment ? stripMongoId(updatedPayment) : null,
      booking: updatedBooking,
    });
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
  const cols = await getCollections();
  const removed = await cols.payments.findOne({ id });
  if (!removed) {
    return NextResponse.json(
      { error: "Payment record not found." },
      { status: 404 }
    );
  }

  await cols.payments.deleteOne({ id });
  const updatedBooking = await recalculateBookingPayments(removed.bookingId);

  await appendActivityLog(
    auth.user,
    "Payments",
    "PAYMENT_DELETED",
    `Deleted payment ${removed.id} (LKR ${removed.paymentAmount.toLocaleString()}) from ${removed.bookingId}`,
    removed.id
  );

  return NextResponse.json({ success: true, booking: updatedBooking });
}
