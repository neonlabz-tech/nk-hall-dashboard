import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { appendActivityLog, getCollections, stripMongoId } from "@/lib/db";
import { isValidAddress, isValidPhone, normalizePhone } from "@/lib/validation";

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
  const customer = await cols.customers.findOne({ id });
  if (!customer) {
    return NextResponse.json({ error: "Customer not found." }, { status: 404 });
  }

  const [bookings, payments] = await Promise.all([
    cols.bookings.find({ customerId: id }).sort({ eventDate: -1 }).toArray(),
    cols.payments.find({ customerId: id }).sort({ paymentDate: -1 }).toArray(),
  ]);

  return NextResponse.json({
    customer: stripMongoId(customer),
    bookings: bookings.map(stripMongoId),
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
      fullName?: string;
      address?: string;
      phone1?: string;
      phone2?: string;
    };

    const cols = await getCollections();
    const customer = await cols.customers.findOne({ id });
    if (!customer) {
      return NextResponse.json({ error: "Customer not found." }, { status: 404 });
    }

    const updates: Record<string, string> = {};

    if (body.phone1) {
      if (!isValidPhone(body.phone1)) {
        return NextResponse.json(
          { error: "Primary phone number must be a valid Sri Lankan number." },
          { status: 400 }
        );
      }
      const others = await cols.customers
        .find({ id: { $ne: id } })
        .toArray();
      const normalized = normalizePhone(body.phone1);
      const duplicate = others.find(
        (c) => normalizePhone(c.phone1) === normalized
      );
      if (duplicate) {
        return NextResponse.json(
          {
            error: `Phone number ${body.phone1} is already linked to ${duplicate.fullName}.`,
          },
          { status: 409 }
        );
      }
      updates.phone1 = body.phone1.trim();
    }

    if (body.phone2 && !isValidPhone(body.phone2)) {
      return NextResponse.json(
        { error: "Secondary phone number must be a valid Sri Lankan number." },
        { status: 400 }
      );
    }

    if (body.address !== undefined) {
      if (!isValidAddress(body.address)) {
        return NextResponse.json(
          { error: "Please enter a complete address (at least 5 characters)." },
          { status: 400 }
        );
      }
      updates.address = body.address.trim();
    }

    if (body.phone2 !== undefined) updates.phone2 = body.phone2.trim();

    if (body.fullName !== undefined) {
      const trimmedName = body.fullName.trim();
      if (!trimmedName) {
        return NextResponse.json(
          { error: "Full name cannot be empty." },
          { status: 400 }
        );
      }
      updates.fullName = trimmedName;
      await Promise.all([
        cols.bookings.updateMany(
          { customerId: id },
          { $set: { customerName: updates.fullName } }
        ),
        cols.payments.updateMany(
          { customerId: id },
          { $set: { customerName: updates.fullName } }
        ),
      ]);
    }

    await cols.customers.updateOne({ id }, { $set: updates });
    const updated = await cols.customers.findOne({ id });

    await appendActivityLog(
      auth.user,
      "Customers",
      "CUSTOMER_UPDATED",
      `Updated customer ${updated?.fullName ?? id} (${id})`,
      id
    );

    return NextResponse.json({
      customer: updated ? stripMongoId(updated) : null,
    });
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
  const cols = await getCollections();
  const existing = await cols.customers.findOne({ id });
  if (!existing) {
    return NextResponse.json({ error: "Customer not found." }, { status: 404 });
  }

  const activeBooking = await cols.bookings.findOne({
    customerId: id,
    bookingStatus: { $ne: "Cancelled" },
  });
  if (activeBooking) {
    return NextResponse.json(
      {
        error:
          "Cannot delete a customer with active bookings. Cancel or reassign their bookings first.",
      },
      { status: 409 }
    );
  }

  await cols.customers.deleteOne({ id });
  await appendActivityLog(
    auth.user,
    "Customers",
    "CUSTOMER_DELETED",
    `Deleted customer ${existing.fullName} (${existing.id})`,
    existing.id
  );

  return NextResponse.json({ success: true });
}
