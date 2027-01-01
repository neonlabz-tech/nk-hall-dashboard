import { NextResponse } from "next/server";
import { requirePageAccess } from "@/lib/auth";
import {
  appendActivityLog,
  getCollections,
  nextSequentialId,
  stripMongoId,
} from "@/lib/db";
import { getTodayISO } from "@/lib/format";
import type { ExpenseRecord, PaymentMethod } from "@/types";

export async function GET(request: Request) {
  const auth = await requirePageAccess("payments");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const search = (searchParams.get("search") || "").trim().toLowerCase();
  const category = (searchParams.get("category") || "").trim();
  const paymentMethod = (searchParams.get("paymentMethod") || "").trim();
  const staffId = (searchParams.get("staffId") || "").trim();
  const bookingId = (searchParams.get("bookingId") || "").trim();
  const from = (searchParams.get("from") || "").trim();
  const to = (searchParams.get("to") || "").trim();

  const cols = await getCollections();
  const filter: Record<string, unknown> = {};
  if (category) filter.category = category;
  if (paymentMethod) filter.paymentMethod = paymentMethod;
  if (staffId) filter.staffId = staffId;
  if (bookingId) filter.bookingId = bookingId;
  if (from && to) {
    filter.expenseDate = { $gte: from, $lte: to };
  } else if (from) {
    filter.expenseDate = { $gte: from };
  } else if (to) {
    filter.expenseDate = { $lte: to };
  }

  const rawExpenses = await cols.expenses
    .find(filter)
    .sort({ expenseDate: -1, createdAt: -1 })
    .toArray();

  let expenses = rawExpenses.map(stripMongoId);

  if (search) {
    expenses = expenses.filter(
      (e) =>
        e.id.toLowerCase().includes(search) ||
        e.title.toLowerCase().includes(search) ||
        e.category.toLowerCase().includes(search) ||
        (e.paidTo || "").toLowerCase().includes(search) ||
        (e.referenceNo || "").toLowerCase().includes(search) ||
        (e.notes || "").toLowerCase().includes(search)
    );
  }

  return NextResponse.json({ expenses });
}

export async function POST(request: Request) {
  const auth = await requirePageAccess("payments");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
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

    const title = (body.title || "").trim();
    const category = (body.category || "").trim();
    const amount = Number(body.amount);

    if (!title) {
      return NextResponse.json(
        { error: "Please enter an expense description or title." },
        { status: 400 }
      );
    }
    if (!category) {
      return NextResponse.json(
        { error: "Please select or type an expense category." },
        { status: 400 }
      );
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json(
        { error: "Expense amount must be greater than zero." },
        { status: 400 }
      );
    }

    const cols = await getCollections();
    const existingIds = (
      await cols.expenses.find({}, { projection: { id: 1 } }).toArray()
    ).map((e) => e.id);
    const id = nextSequentialId("EXP", existingIds);
    const nowIso = new Date().toISOString();

    const staffId = (body.staffId || "").trim() || undefined;
    let staffName = (body.staffName || "").trim() || undefined;
    if (staffId && !staffName) {
      const staffDoc = await cols.staffs.findOne({ id: staffId });
      if (staffDoc) staffName = staffDoc.fullName;
    }

    const bookingId = (body.bookingId || "").trim() || undefined;
    let bookingLabel = (body.bookingLabel || "").trim() || undefined;
    if (bookingId && !bookingLabel) {
      const bookingDoc = await cols.bookings.findOne({ id: bookingId });
      if (bookingDoc) {
        bookingLabel = `${bookingDoc.id} • ${bookingDoc.eventName} (${bookingDoc.eventDate})`;
      }
    }

    const record: ExpenseRecord = {
      id,
      title,
      category,
      amount,
      paymentMethod: body.paymentMethod || "Cash",
      expenseDate: (body.expenseDate || "").trim() || getTodayISO(),
      paidTo: (body.paidTo || "").trim() || staffName || undefined,
      staffId,
      staffName,
      bookingId,
      bookingLabel,
      referenceNo: (body.referenceNo || "").trim() || undefined,
      notes: (body.notes || "").trim() || undefined,
      recordedBy: auth.user.name,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await cols.expenses.insertOne(record);
    await appendActivityLog(
      auth.user,
      "Finance",
      "EXPENSE_ADDED",
      `Recorded ${category} expense ${id} (${title}) of LKR ${amount.toLocaleString()}`,
      id
    );

    return NextResponse.json({ expense: record }, { status: 201 });
  } catch (err) {
    console.error("Create expense error:", err);
    return NextResponse.json(
      { error: "Failed to record expense." },
      { status: 500 }
    );
  }
}
