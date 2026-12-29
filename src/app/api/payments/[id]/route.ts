import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import {
  appendActivityLog,
  getCollections,
  recalculateBookingPayments,
  stripMongoId,
} from "@/lib/db";
import type { PaymentMethod, PaymentType } from "@/types";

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

    const updates: Record<string, unknown> = {
      updatedAt: new Date().toISOString(),
    };

    if (body.paymentAmount !== undefined) {
      const nextAmount = Number(body.paymentAmount);
      if (Number.isNaN(nextAmount) || nextAmount <= 0) {
        return NextResponse.json(
          { error: "Payment amount must be greater than 0." },
          { status: 400 }
        );
      }

      const otherPayments = await cols.payments
        .find({ bookingId: booking.id, id: { $ne: payment.id } })
        .toArray();
      const otherPaid = otherPayments.reduce(
        (sum, p) => sum + p.paymentAmount,
        0
      );
      const maxAllowed = Math.max(0, booking.totalAmount - otherPaid);
      const canAdjust =
        body.authorizedAdjustment && auth.user.role === "super_admin";

      if (nextAmount > maxAllowed && !canAdjust) {
        return NextResponse.json(
          {
            error: `Updated amount exceeds remaining balance (LKR ${maxAllowed.toLocaleString()}).`,
          },
          { status: 400 }
        );
      }

      updates.paymentAmount = nextAmount;
      updates.authorizedAdjustment = Boolean(canAdjust);
    }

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
      `Updated payment ${id} to LKR ${(updatedPayment?.paymentAmount ?? 0).toLocaleString()} for ${booking.id}`,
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
