import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { appendActivityLog, readDb, writeDb } from "@/lib/db";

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
  const customer = db.customers.find((c) => c.id === id);
  if (!customer) {
    return NextResponse.json({ error: "Customer not found." }, { status: 404 });
  }

  const bookings = db.bookings
    .filter((b) => b.customerId === id)
    .sort((a, b) => b.eventDate.localeCompare(a.eventDate));
  const payments = db.payments
    .filter((p) => p.customerId === id)
    .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));

  return NextResponse.json({ customer, bookings, payments });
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

    const db = await readDb();
    const customer = db.customers.find((c) => c.id === id);
    if (!customer) {
      return NextResponse.json({ error: "Customer not found." }, { status: 404 });
    }

    const normalizedPhone = phone1.replace(/\s+/g, "");
    const duplicate = db.customers.find(
      (c) =>
        c.id !== id && c.phone1.replace(/\s+/g, "") === normalizedPhone
    );
    if (duplicate) {
      return NextResponse.json(
        {
          error: `Another customer already uses phone number ${phone1} (${duplicate.fullName} - ${duplicate.id}).`,
        },
        { status: 409 }
      );
    }

    customer.fullName = fullName;
    customer.address = address;
    customer.phone1 = phone1;
    customer.phone2 = phone2;

    for (const b of db.bookings) {
      if (b.customerId === id) b.customerName = fullName;
    }
    for (const p of db.payments) {
      if (p.customerId === id) p.customerName = fullName;
    }

    appendActivityLog(
      db,
      auth.user,
      "Customers",
      "CUSTOMER_UPDATED",
      `Updated customer ${customer.fullName} (${customer.id})`,
      customer.id
    );
    await writeDb(db);

    return NextResponse.json({ customer });
  } catch {
    return NextResponse.json(
      { error: "Failed to update customer." },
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
  const index = db.customers.findIndex((c) => c.id === id);
  if (index === -1) {
    return NextResponse.json({ error: "Customer not found." }, { status: 404 });
  }

  const hasActiveBookings = db.bookings.some(
    (b) => b.customerId === id && b.bookingStatus !== "Cancelled"
  );
  if (hasActiveBookings) {
    return NextResponse.json(
      {
        error:
          "Cannot delete customer with active bookings. Cancel or delete their bookings first.",
      },
      { status: 409 }
    );
  }

  const [removed] = db.customers.splice(index, 1);
  appendActivityLog(
    db,
    auth.user,
    "Customers",
    "CUSTOMER_DELETED",
    `Deleted customer ${removed.fullName} (${removed.id})`,
    removed.id
  );
  await writeDb(db);

  return NextResponse.json({ success: true });
}
