import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { appendActivityLog, getCollections, stripMongoId } from "@/lib/db";
import { isValidPhone, normalizePhone } from "@/lib/validation";
import type { StaffSalaryType, StaffStatus } from "@/types";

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
  const staff = await cols.staffs.findOne({ id });
  if (!staff) {
    return NextResponse.json(
      { error: "Staff member not found." },
      { status: 404 }
    );
  }

  const payments = (
    await cols.expenses
      .find({ staffId: id })
      .sort({ expenseDate: -1, createdAt: -1 })
      .toArray()
  ).map(stripMongoId);

  return NextResponse.json({
    staff: stripMongoId(staff),
    payments,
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
    const cols = await getCollections();
    const existing = await cols.staffs.findOne({ id });
    if (!existing) {
      return NextResponse.json(
        { error: "Staff member not found." },
        { status: 404 }
      );
    }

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

    const updates: Record<string, unknown> = {
      updatedAt: new Date().toISOString(),
    };

    if (body.fullName !== undefined) {
      const trimmed = body.fullName.trim();
      if (!trimmed) {
        return NextResponse.json(
          { error: "Staff full name cannot be empty." },
          { status: 400 }
        );
      }
      updates.fullName = trimmed;
    }

    if (body.role !== undefined) {
      const trimmed = body.role.trim();
      if (!trimmed) {
        return NextResponse.json(
          { error: "Staff role cannot be empty." },
          { status: 400 }
        );
      }
      updates.role = trimmed;
    }

    if (body.phone1 !== undefined) {
      const trimmed = body.phone1.trim();
      if (!trimmed || !isValidPhone(trimmed)) {
        return NextResponse.json(
          { error: "Primary phone number must be a valid Sri Lankan number." },
          { status: 400 }
        );
      }
      const others = await cols.staffs.find({ id: { $ne: id } }).toArray();
      const normalized = normalizePhone(trimmed);
      const duplicate = others.find(
        (s) => normalizePhone(s.phone1) === normalized
      );
      if (duplicate) {
        return NextResponse.json(
          {
            error: `Phone number ${trimmed} is already linked to ${duplicate.fullName}.`,
          },
          { status: 409 }
        );
      }
      updates.phone1 = trimmed;
    }

    if (body.phone2 !== undefined) {
      const trimmed = body.phone2.trim();
      if (trimmed && !isValidPhone(trimmed)) {
        return NextResponse.json(
          { error: "Secondary phone number must be a valid Sri Lankan number." },
          { status: 400 }
        );
      }
      updates.phone2 = trimmed;
    }

    if (body.nic !== undefined) updates.nic = body.nic.trim();
    if (body.address !== undefined) updates.address = body.address.trim();
    if (body.salaryType) updates.salaryType = body.salaryType;
    if (body.defaultSalary !== undefined) {
      const amount = Number(body.defaultSalary);
      if (!Number.isFinite(amount) || amount < 0) {
        return NextResponse.json(
          { error: "Default salary / rate must be 0 or greater." },
          { status: 400 }
        );
      }
      updates.defaultSalary = amount;
    }
    if (body.status) updates.status = body.status;
    if (body.joinedDate !== undefined)
      updates.joinedDate = body.joinedDate.trim();
    if (body.notes !== undefined) updates.notes = body.notes.trim();

    await cols.staffs.updateOne({ id }, { $set: updates });

    // Keep linked expense staffName/paidTo synced if name changed
    if (updates.fullName && updates.fullName !== existing.fullName) {
      await cols.expenses.updateMany(
        { staffId: id },
        {
          $set: {
            staffName: updates.fullName as string,
            paidTo: updates.fullName as string,
          },
        }
      );
    }

    const updated = await cols.staffs.findOne({ id });
    await appendActivityLog(
      auth.user,
      "Staffs",
      "STAFF_UPDATED",
      `Updated staff ${updated?.fullName ?? id} (${id})`,
      id
    );

    return NextResponse.json({
      staff: updated ? stripMongoId(updated) : null,
    });
  } catch (err) {
    console.error("Update staff error:", err);
    return NextResponse.json(
      { error: "Failed to update staff member." },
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
  const existing = await cols.staffs.findOne({ id });
  if (!existing) {
    return NextResponse.json(
      { error: "Staff member not found." },
      { status: 404 }
    );
  }

  const linkedExpense = await cols.expenses.findOne({ staffId: id });
  if (linkedExpense) {
    return NextResponse.json(
      {
        error:
          "Cannot delete a staff member with recorded salary/wage payments. Mark them as Inactive instead to preserve financial reports.",
      },
      { status: 409 }
    );
  }

  await cols.staffs.deleteOne({ id });
  await appendActivityLog(
    auth.user,
    "Staffs",
    "STAFF_DELETED",
    `Deleted staff ${existing.fullName} (${existing.id})`,
    existing.id
  );

  return NextResponse.json({ success: true });
}
