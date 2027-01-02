import { NextResponse } from "next/server";
import { getDefaultPagesForRole } from "@/config/navigation";
import { hashPassword, requirePageAccess } from "@/lib/auth";
import {
  appendActivityLog,
  getCollections,
  nextSequentialId,
  stripMongoId,
} from "@/lib/db";
import { isValidEmail } from "@/lib/validation";
import type { PagePermissionKey, UserRole } from "@/types";

const VALID_PAGES: PagePermissionKey[] = [
  "overview",
  "bookings",
  "customers",
  "staffs",
  "payments",
  "analytics",
  "settings",
];

function isMainSuperAdmin(user: { id: string; username: string }): boolean {
  return user.id === "USR-001" || user.username.toLowerCase() === "superadmin";
}

function sanitizePages(pages: unknown, role: UserRole): PagePermissionKey[] {
  if (!Array.isArray(pages)) return getDefaultPagesForRole(role);
  const filtered = pages.filter(
    (p): p is PagePermissionKey =>
      typeof p === "string" && VALID_PAGES.includes(p as PagePermissionKey)
  );
  const roleScoped =
    role === "super_admin"
      ? Array.from(new Set<PagePermissionKey>([...filtered, "settings"]))
      : filtered.filter((p) => p !== "settings");
  return roleScoped.length > 0 ? roleScoped : getDefaultPagesForRole(role);
}

export async function GET() {
  const auth = await requirePageAccess("settings");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const cols = await getCollections();
  const rawUsers = await cols.users.find({}).toArray();
  const users = rawUsers.map((raw) => {
    const { passwordHash: _ignored, ...safe } = stripMongoId(raw);
    return {
      ...safe,
      allowedPages:
        Array.isArray(safe.allowedPages) && safe.allowedPages.length > 0
          ? safe.allowedPages
          : getDefaultPagesForRole(safe.role),
    };
  });
  return NextResponse.json({ users });
}

export async function POST(request: Request) {
  const auth = await requirePageAccess("settings");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = (await request.json()) as {
      name?: string;
      username?: string;
      email?: string;
      password?: string;
      role?: UserRole;
      allowedPages?: PagePermissionKey[];
    };

    if (
      !body.name ||
      !body.username ||
      !body.email ||
      !body.password ||
      !body.role
    ) {
      return NextResponse.json(
        { error: "All user fields are required." },
        { status: 400 }
      );
    }

    if (!isValidEmail(body.email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    if (!Array.isArray(body.allowedPages) || body.allowedPages.length === 0) {
      return NextResponse.json(
        { error: "Please select at least one dashboard page for this account." },
        { status: 400 }
      );
    }

    const cols = await getCollections();
    const existingUsers = await cols.users.find({}).toArray();
    const exists = existingUsers.some(
      (u) =>
        u.email.toLowerCase() === body.email!.toLowerCase() ||
        u.username.toLowerCase() === body.username!.toLowerCase()
    );
    if (exists) {
      return NextResponse.json(
        { error: "An account with this email or username already exists." },
        { status: 409 }
      );
    }

    const allowedPages = sanitizePages(body.allowedPages, body.role);

    const newUser = {
      id: nextSequentialId(
        "USR-",
        existingUsers.map((u) => u.id)
      ),
      name: body.name.trim(),
      username: body.username.trim().toLowerCase(),
      email: body.email.trim().toLowerCase(),
      passwordHash: hashPassword(body.password),
      role: body.role,
      allowedPages,
      active: true,
      createdAt: new Date().toISOString(),
    };

    await cols.users.insertOne(newUser);
    await appendActivityLog(
      auth.user,
      "Settings",
      "USER_CREATED",
      `Created ${newUser.role} account for ${newUser.name} with access to: ${allowedPages.join(", ")}`,
      newUser.id
    );

    const { passwordHash: _ignored, ...safeUser } = newUser;
    return NextResponse.json({ user: safeUser }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Failed to create admin account." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const auth = await requirePageAccess("settings");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = (await request.json()) as {
      id?: string;
      name?: string;
      username?: string;
      email?: string;
      password?: string;
      active?: boolean;
      role?: UserRole;
      allowedPages?: PagePermissionKey[];
    };

    if (!body.id) {
      return NextResponse.json(
        { error: "User ID is required." },
        { status: 400 }
      );
    }

    const cols = await getCollections();
    const target = await cols.users.findOne({ id: body.id });
    if (!target) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const isSelf = target.id === auth.user.id;
    const isProtectedSuperAdmin = isSelf || isMainSuperAdmin(target);

    if (isProtectedSuperAdmin && body.active === false) {
      return NextResponse.json(
        { error: "The main Super Admin account cannot be deactivated." },
        { status: 400 }
      );
    }
    if (isProtectedSuperAdmin && body.role && body.role !== "super_admin") {
      return NextResponse.json(
        { error: "The main Super Admin role cannot be downgraded." },
        { status: 400 }
      );
    }

    const updates: Record<string, unknown> = {};
    const changedFields: string[] = [];

    if (body.name !== undefined) {
      const trimmedName = body.name.trim();
      if (!trimmedName) {
        return NextResponse.json(
          { error: "Full name cannot be empty." },
          { status: 400 }
        );
      }
      if (trimmedName !== target.name) {
        updates.name = trimmedName;
        changedFields.push(`Name -> ${trimmedName}`);
      }
    }

    if (body.username !== undefined) {
      const normalizedUsername = body.username.trim().toLowerCase();
      if (!normalizedUsername || normalizedUsername.length < 3) {
        return NextResponse.json(
          { error: "Username must be at least 3 characters." },
          { status: 400 }
        );
      }
      if (/\s/.test(normalizedUsername)) {
        return NextResponse.json(
          { error: "Username cannot contain spaces." },
          { status: 400 }
        );
      }
      if (normalizedUsername !== target.username.toLowerCase()) {
        const otherUsers = await cols.users
          .find({ id: { $ne: target.id } })
          .toArray();
        const duplicateUsername = otherUsers.some(
          (u) => u.username.toLowerCase() === normalizedUsername
        );
        if (duplicateUsername) {
          return NextResponse.json(
            { error: `Username "@${normalizedUsername}" is already taken.` },
            { status: 409 }
          );
        }
        updates.username = normalizedUsername;
        changedFields.push(`Username -> @${normalizedUsername}`);
      }
    }

    if (body.email !== undefined) {
      const normalizedEmail = body.email.trim().toLowerCase();
      if (!isValidEmail(normalizedEmail)) {
        return NextResponse.json(
          { error: "Please enter a valid email address." },
          { status: 400 }
        );
      }
      if (normalizedEmail !== target.email.toLowerCase()) {
        const otherUsers = await cols.users
          .find({ id: { $ne: target.id } })
          .toArray();
        const duplicateEmail = otherUsers.some(
          (u) => u.email.toLowerCase() === normalizedEmail
        );
        if (duplicateEmail) {
          return NextResponse.json(
            { error: `Email "${normalizedEmail}" is already in use.` },
            { status: 409 }
          );
        }
        updates.email = normalizedEmail;
        changedFields.push(`Email -> ${normalizedEmail}`);
      }
    }

    if (body.password !== undefined && body.password.trim() !== "") {
      if (body.password.length < 6) {
        return NextResponse.json(
          { error: "New password must be at least 6 characters." },
          { status: 400 }
        );
      }
      updates.passwordHash = hashPassword(body.password);
      changedFields.push("Password updated");
    }

    const nextRole = body.role ?? target.role;
    if (body.active !== undefined && body.active !== target.active) {
      updates.active = body.active;
      changedFields.push(`Active -> ${body.active}`);
    }
    if (body.role !== undefined && body.role !== target.role) {
      updates.role = body.role;
      changedFields.push(`Role -> ${body.role}`);
    }
    if (body.allowedPages !== undefined) {
      if (body.allowedPages.length === 0) {
        return NextResponse.json(
          { error: "At least one page permission must remain selected." },
          { status: 400 }
        );
      }
      updates.allowedPages = sanitizePages(body.allowedPages, nextRole);
      changedFields.push(
        `Pages -> ${(updates.allowedPages as PagePermissionKey[]).join(", ")}`
      );
    }

    if (Object.keys(updates).length > 0) {
      await cols.users.updateOne({ id: target.id }, { $set: updates });
    }
    const updated = await cols.users.findOne({ id: target.id });

    await appendActivityLog(
      auth.user,
      "Settings",
      updates.passwordHash ? "USER_PASSWORD_UPDATED" : "USER_UPDATED",
      `Updated account ${updated?.name ?? target.name} (@${updated?.username ?? target.username})${changedFields.length > 0 ? `: ${changedFields.join(", ")}` : ""}`,
      target.id
    );

    if (!updated) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }
    const { passwordHash: _ignored, ...safeUser } = stripMongoId(updated);
    return NextResponse.json({ user: safeUser });
  } catch {
    return NextResponse.json(
      { error: "Failed to update account." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const auth = await requirePageAccess("settings");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const { searchParams } = new URL(request.url);
    let targetId = (searchParams.get("id") || "").trim();
    if (!targetId) {
      try {
        const body = (await request.json()) as { id?: string };
        targetId = (body.id || "").trim();
      } catch {
        // No JSON body
      }
    }

    if (!targetId) {
      return NextResponse.json(
        { error: "User ID is required." },
        { status: 400 }
      );
    }

    const cols = await getCollections();
    const target = await cols.users.findOne({ id: targetId });
    if (!target) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    if (target.id === auth.user.id || isMainSuperAdmin(target)) {
      return NextResponse.json(
        { error: "The main Super Admin account cannot be removed." },
        { status: 400 }
      );
    }

    await cols.users.deleteOne({ id: target.id });
    await appendActivityLog(
      auth.user,
      "Settings",
      "USER_DELETED",
      `Removed admin account ${target.name} (@${target.username}, ${target.email})`,
      target.id
    );

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Failed to remove admin account." },
      { status: 500 }
    );
  }
}
