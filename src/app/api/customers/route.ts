import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import {
  appendActivityLog,
  getCollections,
  nextSequentialId,
  stripMongoId,
} from "@/lib/db";
import { getTodayISO } from "@/lib/format";
import { isValidAddress, isValidPhone, normalizePhone } from "@/lib/validation";
import type { Customer } from "@/types";

export async function GET(request: Request) {
  const auth = await requireAuth();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const search = (searchParams.get("search") || "").trim().toLowerCase();
  const phone = (searchParams.get("phone") || "").replace(/\s+/g, "");

  const cols = await getCollections();
  const [rawCustomers, rawBookings, rawPayments] = await Promise.all([
    cols.customers.find({}).sort({ createdAt: -1 }).toArray(),
    cols.bookings.find({}, { projection: { customerId: 1 } }).toArray(),
    cols.payments
      .find({}, { projection: { customerId: 1, paymentAmount: 1 } })
      .toArray(),
  ]);

  let customers = rawCustomers.map(stripMongoId);

  if (phone) {
    const normalizedQuery = normalizePhone(phone);
    customers = customers.filter(
      (c) =>
        normalizePhone(c.phone1).includes(normalizedQuery) ||
        (c.phone2 && normalizePhone(c.phone2).includes(normalizedQuery))
    );
  } else if (search) {
    customers = customers.filter(
      (c) =>
        c.id.toLowerCase().includes(search) ||
        c.fullName.toLowerCase().includes(search) ||
        c.address.toLowerCase().includes(search) ||
        c.phone1.toLowerCase().includes(search) ||
        (c.phone2 && c.phone2.toLowerCase().includes(search))
    );
  }

  const enriched = customers.map((c) => {
    const bookingCount = rawBookings.filter(
      (b) => b.customerId === c.id
    ).length;
    const totalPaid = rawPayments
      .filter((p) => p.customerId === c.id)
      .reduce((sum, p) => sum + p.paymentAmount, 0);
    return {
      ...c,
      bookingCount,
      totalPaid,
    };
  });

  return NextResponse.json({ customers: enriched });
}

export async function POST(request: Request) {
  const auth = await requireAuth(["super_admin", "admin_owner"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = (await request.json()) as {
      fullName?: string;
      address?: string;
      phone1?: string;
      phone2?: string;
    };

    const fullName = body.fullName?.trim();
    const address = body.address?.trim();
    const phone1 = body.phone1?.trim();
    const phone2 = body.phone2?.trim() || "";

    if (!fullName || !address || !phone1) {
      return NextResponse.json(
        { error: "Full name, address, and primary phone number are required." },
        { status: 400 }
      );
    }

    if (!isValidPhone(phone1)) {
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

    if (!isValidAddress(address)) {
      return NextResponse.json(
        { error: "Please enter a complete address (at least 5 characters)." },
        { status: 400 }
      );
    }

    const cols = await getCollections();
    const existingCustomers = await cols.customers.find({}).toArray();
    const normalizedPhone = normalizePhone(phone1);
    const duplicate = existingCustomers.find(
      (c) => normalizePhone(c.phone1) === normalizedPhone
    );
    if (duplicate) {
      return NextResponse.json(
        {
          error: `A customer with phone number ${phone1} already exists (${duplicate.fullName} - ${duplicate.id}).`,
          existingCustomer: stripMongoId(duplicate),
        },
        { status: 409 }
      );
    }

    const newCustomer: Customer = {
      id: nextSequentialId(
        "CUS-1",
        existingCustomers.map((c) => c.id)
      ),
      fullName,
      address,
      phone1,
      phone2,
      createdAt: getTodayISO(),
    };

    await cols.customers.insertOne(newCustomer);
    await appendActivityLog(
      auth.user,
      "Customers",
      "CUSTOMER_CREATED",
      `Added customer ${newCustomer.fullName} (${newCustomer.id})`,
      newCustomer.id
    );

    return NextResponse.json({ customer: newCustomer }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Failed to create customer." },
      { status: 500 }
    );
  }
}
