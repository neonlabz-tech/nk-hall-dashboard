import { NextResponse } from "next/server";
import {
  getDefaultPagesForRole,
  getFirstAllowedHref,
} from "@/config/navigation";
import {
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifyPassword,
} from "@/lib/auth";
import { appendActivityLog, getCollections } from "@/lib/db";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      identifier?: string;
      password?: string;
    };

    const identifier = body.identifier?.trim().toLowerCase();
    const password = body.password ?? "";

    if (!identifier || !password) {
      return NextResponse.json(
        { error: "Please enter both email/username and password." },
        { status: 400 }
      );
    }

    const cols = await getCollections();
    const user = await cols.users.findOne({
      $or: [
        { email: { $regex: `^${identifier.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" } },
        { username: { $regex: `^${identifier.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" } },
      ],
    });

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { error: "Invalid email/username or password." },
        { status: 401 }
      );
    }

    if (!user.active) {
      return NextResponse.json(
        { error: "Your account is currently deactivated. Contact Super Admin." },
        { status: 403 }
      );
    }

    const allowedPages =
      Array.isArray(user.allowedPages) && user.allowedPages.length > 0
        ? user.allowedPages
        : getDefaultPagesForRole(user.role);

    const sessionUser = {
      id: user.id,
      name: user.name,
      username: user.username,
      email: user.email,
      role: user.role,
      allowedPages,
    };

    await cols.users.updateOne(
      { id: user.id },
      { $set: { lastLoginAt: new Date().toISOString() } }
    );

    await appendActivityLog(
      sessionUser,
      "Auth",
      "USER_LOGIN",
      `${user.name} (${user.role}) signed in to the dashboard`,
      user.id
    );

    const token = signSessionToken(sessionUser);
    const defaultHref = getFirstAllowedHref(allowedPages);
    const response = NextResponse.json({ user: sessionUser, defaultHref });
    const isHttps = request.url.startsWith("https://");
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (err) {
    console.error("Login error:", err);
    const detail =
      process.env.NODE_ENV !== "production" && err instanceof Error
        ? ` (${err.message})`
        : "";
    return NextResponse.json(
      { error: `Authentication failed. Please try again.${detail}` },
      { status: 500 }
    );
  }
}
