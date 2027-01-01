import { NextResponse } from "next/server";
import { requirePageAccess } from "@/lib/auth";
import { appendActivityLog, getCollections, stripMongoId } from "@/lib/db";
import type { PaymentMethod } from "@/types";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePageAccess("payments");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const { id } = await context.params;
    const cols = await getCollections();
    const existing = await cols.expenses.findOne({ id });
    if (!existing) {
      return NextResponse.json(
        { error: "Expense record not found." },
        { status: 404 }
      );
    }

    const body = (await request.json()) as {
      title?: string;
      category?: string;
      amount?: number;
      paymentMethod?: PaymentMethod;
      expenseDate?: string;
      paidTo?: string;
      staffId?: string;
      staffName?: string;
      bookingId?: string;
      bookingLabel?: string;
      referenceNo?: string;
      notes?: string;
    };

    const updates: Record<string, unknown> = {
      updatedAt: new Date().toISOString(),
    };

    if (body.title !== undefined) {
      const title = body.title.trim();
      if (!title) {
        return NextResponse.json(
          { error: "Expense title cannot be empty." },
          { status: 400 }
        );
      }
      updates.title = title;
    }
    if (body.category !== undefined) {
      const category = body.category.trim();
      if (!category) {
        return NextResponse.json(
          { error: "Expense category cannot be empty." },
          { status: 400 }
        );
      }
      updates.category = category;
    }
    if (body.amount !== undefined) {
      const amount = Number(body.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        return NextResponse.json(
          { error: "Expense amount must be greater than zero." },
          { status: 400 }
        );
      }
      updates.amount = amount;
    }
    if (body.paymentMethod) updates.paymentMethod = body.paymentMethod;
    if (body.expenseDate) updates.expenseDate = body.expenseDate.trim();
    if (body.paidTo !== undefined) updates.paidTo = body.paidTo.trim();
    if (body.staffId !== undefined) {
      const nextStaffId = body.staffId.trim();
      updates.staffId = nextStaffId || "";
      if (nextStaffId) {
        const staffDoc = await cols.staffs.findOne({ id: nextStaffId });
        updates.staffName =
          (body.staffName || "").trim() || staffDoc?.fullName || "";
        if (!body.paidTo?.trim() && staffDoc) {
          updates.paidTo = staffDoc.fullName;
        }
      } else {
        updates.staffName = "";
      }
    } else if (body.staffName !== undefined) {
      updates.staffName = body.staffName.trim();
    }
    if (body.bookingId !== undefined) {
      const nextBookingId = body.bookingId.trim();
      updates.bookingId = nextBookingId || "";
      if (nextBookingId) {
        const bookingDoc = await cols.bookings.findOne({ id: nextBookingId });
        updates.bookingLabel =
          (body.bookingLabel || "").trim() ||
          (bookingDoc
            ? `${bookingDoc.id} • ${bookingDoc.eventName} (${bookingDoc.eventDate})`
            : "");
      } else {
        updates.bookingLabel = "";
      }
    } else if (body.bookingLabel !== undefined) {
      updates.bookingLabel = body.bookingLabel.trim();
    }
    if (body.referenceNo !== undefined)
      updates.referenceNo = body.referenceNo.trim();
    if (body.notes !== undefined) updates.notes = body.notes.trim();

    await cols.expenses.updateOne({ id }, { $set: updates });
    const updated = await cols.expenses.findOne({ id });

    await appendActivityLog(
      auth.user,
      "Finance",
      "EXPENSE_UPDATED",
      `Updated expense ${id}`,
      id
    );

    return NextResponse.json({
      expense: updated ? stripMongoId(updated) : null,
    });
  } catch (err) {
    console.error("Update expense error:", err);
    return NextResponse.json(
      { error: "Failed to update expense." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePageAccess("payments");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  if (auth.user.role !== "super_admin") {
    return NextResponse.json(
      { error: "Only Super Admin can delete expense records." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const cols = await getCollections();
  const existing = await cols.expenses.findOne({ id });
  if (!existing) {
    return NextResponse.json(
      { error: "Expense record not found." },
      { status: 404 }
    );
  }

  await cols.expenses.deleteOne({ id });
  await appendActivityLog(
    auth.user,
    "Finance",
    "EXPENSE_DELETED",
    `Deleted expense ${id} (${existing.title}) of LKR ${existing.amount.toLocaleString()}`,
    id
  );

  return NextResponse.json({ ok: true });
}
