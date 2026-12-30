import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import {
  appendActivityLog,
  nextSequentialId,
  readDb,
  recalculateBookingPayments,
  writeDb,
} from "@/lib/db";
import { getTodayISO } from "@/lib/format";
import type { PaymentMethod, PaymentRecord, PaymentType } from "@/types";

export async function GET(request: Request) {
  const auth = await requireAuth();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const bookingId = (searchParams.get("bookingId") || "").trim().toLowerCase();
  const customerName = (searchParams.get("customerName") || "").trim().toLowerCase();
  const bookingDate = searchParams.get("bookingDate") || "";
  const paymentDate = searchParams.get("paymentDate") || "";
  const paymentStatus = searchParams.get("paymentStatus") || "";

  const db = await readDb();
  const bookingMap = new Map(db.bookings.map((b) => [b.id, b]));

  let payments = db.payments.map((p) => {
    const b = bookingMap.get(p.bookingId);
    return {
      ...p,
      bookingDate: b?.bookingDate || "",
      eventDate: b?.eventDate || "",
      paymentStatus: b?.paymentStatus || "Unpaid",
      totalPaidForBooking: b?.totalPaid ?? p.paymentAmount,
      remainingBalance: b?.remainingBalance ?? 0,
    };
  });

  if (bookingId) {
    payments = payments.filter((p) => p.bookingId.toLowerCase().includes(bookingId));
  }
  if (customerName) {
    payments = payments.filter((p) =>
      p.customerName.toLowerCase().includes(customerName)
    );
  }
  if (bookingDate) {
    payments = payments.filter((p) => p.bookingDate === bookingDate);
  }
  if (paymentDate) {
    payments = payments.filter((p) => p.paymentDate === paymentDate);
  }
  if (paymentStatus) {
    payments = payments.filter((p) => p.paymentStatus === paymentStatus);
  }

  payments.sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));

  return NextResponse.json({
    payments,
    bookings: db.bookings.filter((b) => b.bookingStatus !== "Cancelled"),
  });
}

export async function POST(request: Request) {
  const auth = await requireAuth(["super_admin", "admin_owner"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = (await request.json()) as {
      bookingId?: string;
      paymentAmount?: number;
      paymentType?: PaymentType;
      paymentMethod?: PaymentMethod;
      paymentDate?: string;
      notes?: string;
      authorizedAdjustment?: boolean;
    };

    if (!body.bookingId || !body.paymentType || !body.paymentMethod) {
      return NextResponse.json(
        { error: "Booking, payment type, and payment method are required." },
        { status: 400 }
      );
    }

    const paymentAmount = Number(body.paymentAmount);
    if (Number.isNaN(paymentAmount) || paymentAmount <= 0) {
      return NextResponse.json(
        { error: "Payment amount must be greater than 0." },
        { status: 400 }
      );
    }

    const db = await readDb();
    const booking = db.bookings.find((b) => b.id === body.bookingId);
    if (!booking) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }

    const canAdjust =
      body.authorizedAdjustment && auth.user.role === "super_admin";

    if (paymentAmount > booking.remainingBalance && !canAdjust) {
      return NextResponse.json(
        {
          error: `Payment amount (LKR ${paymentAmount.toLocaleString()}) exceeds remaining balance (LKR ${booking.remainingBalance.toLocaleString()}). Only a Super Admin can authorize an over-balance adjustment.`,
        },
        { status: 400 }
      );
    }

    const nowIso = new Date().toISOString();
    const payment: PaymentRecord = {
      id: nextSequentialId(
        "PAY",
        db.payments.map((p) => p.id)
      ),
      bookingId: booking.id,
      customerId: booking.customerId,
      customerName: booking.customerName,
      totalBookingAmount: booking.totalAmount,
      paymentAmount,
      paymentType: body.paymentType,
      paymentMethod: body.paymentMethod,
      paymentDate: body.paymentDate || getTodayISO(),
      notes: body.notes?.trim() || "",
      authorizedAdjustment: Boolean(canAdjust),
      recordedBy: auth.user.name,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.payments.unshift(payment);
    const updatedBooking = recalculateBookingPayments(db, booking.id);

    appendActivityLog(
      db,
      auth.user,
      "Payments",
      "PAYMENT_RECORDED",
      `Recorded manual ${payment.paymentMethod} payment of LKR ${payment.paymentAmount.toLocaleString()} for ${booking.id}`,
      payment.id
    );
    await writeDb(db);

    return NextResponse.json(
      { payment, booking: updatedBooking },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to record payment." },
      { status: 500 }
    );
  }
}
