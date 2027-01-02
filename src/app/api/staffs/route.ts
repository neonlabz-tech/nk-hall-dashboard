import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import {
  appendActivityLog,
  getCollections,
  nextSequentialId,
  stripMongoId,
} from "@/lib/db";
import { getTodayISO } from "@/lib/format";
import { isValidPhone, normalizePhone } from "@/lib/validation";
import type { Staff, StaffSalaryType, StaffStatus } from "@/types";

export async function GET(request: Request) {
  const auth = await requireAuth();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const search = (searchParams.get("search") || "").trim().toLowerCase();
  const status = (searchParams.get("status") || "").trim();
  const role = (searchParams.get("role") || "").trim();
  const salaryType = (searchParams.get("salaryType") || "").trim();

  const cols = await getCollections();
  const filter: Record<string, unknown> = {};
  if (status) filter.status = status;
  if (role) filter.role = role;
  if (salaryType) filter.salaryType = salaryType;

  const [rawStaffs, rawExpenses] = await Promise.all([
    cols.staffs.find(filter).sort({ createdAt: -1 }).toArray(),
    cols.expenses
      .find({ staffId: { $exists: true, $ne: "" } })
      .sort({ expenseDate: -1, createdAt: -1 })
      .toArray(),
  ]);

  let staffs = rawStaffs.map(stripMongoId);
  const staffExpenses = rawExpenses.map(stripMongoId);

  if (search) {
    staffs = staffs.filter(
      (s) =>
        s.id.toLowerCase().includes(search) ||
        s.fullName.toLowerCase().includes(search) ||
        s.role.toLowerCase().includes(search) ||
        s.phone1.toLowerCase().includes(search) ||
        (s.phone2 || "").toLowerCase().includes(search) ||
        (s.nic || "").toLowerCase().includes(search)
    );
  }

  const now = new Date();
  const currentMonthPrefix = `${now.getFullYear()}-${String(
    now.getMonth() + 1
  ).padStart(2, "0")}`;

  const enriched = staffs.map((staff) => {
    const payments = staffExpenses.filter((e) => e.staffId === staff.id);
    const totalPaid = payments.reduce((sum, e) => sum + e.amount, 0);
    const paidThisMonth = payments
      .filter((e) => e.expenseDate.startsWith(currentMonthPrefix))
      .reduce((sum, e) => sum + e.amount, 0);
    const eventsWorked = new Set(
      payments.map((e) => e.bookingId).filter(Boolean)
    ).size;

    return {
      ...staff,
      totalPaid,
      paidThisMonth,
      paymentCount: payments.length,
      eventsWorked,
      lastPaymentDate: payments[0]?.expenseDate || null,
    };
  });

  return NextResponse.json({
    staffs: enriched,
    staffExpenses,
  });
}

export async function POST(request: Request) {
  const auth = await requireAuth(["super_admin", "admin_owner"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = (await request.json()) as {
      fullName?: string;
      role?: string;
      phone1?: string;
      phone2?: string;
      nic?: string;
      address?: string;
      salaryType?: StaffSalaryType;
      defaultSalary?: number;
      status?: StaffStatus;
      joinedDate?: string;
      notes?: string;
    };

    const fullName = (body.fullName || "").trim();
    const role = (body.role || "").trim();
    const phone1 = (body.phone1 || "").trim();
    const phone2 = (body.phone2 || "").trim();
    const defaultSalary = Number(body.defaultSalary);

    if (!fullName) {
      return NextResponse.json(
        { error: "Staff full name is required." },
        { status: 400 }
      );
    }
    if (!role) {
      return NextResponse.json(
        { error: "Staff role / designation is required." },
        { status: 400 }
      );
    }
    if (!phone1 || !isValidPhone(phone1)) {
      return NextResponse.json(
        { error: "Primary phone number must be a valid Sri Lankan number." },
        { status: 400 }
      );
    }
    if (phone2 && !isValidPhone(phone2)) {
      return NextResponse.json(
        { error: "Secondary phone number must be a valid Sri Lankan number." },
        { status: 400 }
      );
    }
    if (!Number.isFinite(defaultSalary) || defaultSalary < 0) {
      return NextResponse.json(
        { error: "Default salary / rate must be 0 or greater." },
        { status: 400 }
      );
    }

    const cols = await getCollections();
    const allStaffs = await cols.staffs.find({}).toArray();
    const normalized = normalizePhone(phone1);
    const duplicate = allStaffs.find(
      (s) => normalizePhone(s.phone1) === normalized
    );
    if (duplicate) {
      return NextResponse.json(
        {
          error: `A staff member with phone ${phone1} already exists (${duplicate.fullName} - ${duplicate.id}).`,
        },
        { status: 409 }
      );
    }

    const id = nextSequentialId(
      "STF",
      allStaffs.map((s) => s.id)
    );
    const nowIso = new Date().toISOString();

    const staff: Staff = {
      id,
      fullName,
      role,
      phone1,
      phone2: phone2 || undefined,
      nic: (body.nic || "").trim() || undefined,
      address: (body.address || "").trim() || undefined,
      salaryType: body.salaryType || "Monthly",
      defaultSalary,
      status: body.status || "Active",
      joinedDate: (body.joinedDate || "").trim() || getTodayISO(),
      notes: (body.notes || "").trim() || undefined,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await cols.staffs.insertOne(staff);
    await appendActivityLog(
      auth.user,
      "Staffs",
      "STAFF_CREATED",
      `Added staff ${staff.fullName} (${staff.role}) - ${staff.id}`,
      staff.id
    );

    return NextResponse.json({ staff }, { status: 201 });
  } catch (err) {
    console.error("Create staff error:", err);
    return NextResponse.json(
      { error: "Failed to create staff member." },
      { status: 500 }
    );
  }
}
