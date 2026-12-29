import crypto from "crypto";
import { cookies } from "next/headers";
import { getDefaultPagesForRole } from "@/config/navigation";
import type { PagePermissionKey, SessionUser, UserRole } from "@/types";

export const SESSION_COOKIE_NAME = "nk_hall_session";
const SESSION_SECRET =
  process.env.AUTH_SECRET || "nk-wedding-hall-dashboard-secret-key-2026";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export function hashPassword(password: string): string {
  return crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(password)
    .digest("hex");
}

export function verifyPassword(password: string, hash: string): boolean {
  const computed = hashPassword(password);
  const a = Buffer.from(computed);
  const b = Buffer.from(hash);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

interface TokenPayload extends SessionUser {
  exp: number;
}

export function signSessionToken(user: SessionUser): string {
  const payload: TokenPayload = {
    ...user,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString(
    "base64url"
  );
  const signature = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(encodedPayload)
    .digest("base64url");
  return `${encodedPayload}.${signature}`;
}

export function verifySessionToken(token: string): SessionUser | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [encodedPayload, signature] = parts;
    const expectedSig = crypto
      .createHmac("sha256", SESSION_SECRET)
      .update(encodedPayload)
      .digest("base64url");

    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }

    const parsed = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf-8")
    ) as TokenPayload;

    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }

    return {
      id: parsed.id,
      name: parsed.name,
      username: parsed.username,
      email: parsed.email,
      role: parsed.role,
      allowedPages:
        Array.isArray(parsed.allowedPages) && parsed.allowedPages.length > 0
          ? parsed.allowedPages
          : getDefaultPagesForRole(parsed.role),
    };
  } catch {
    return null;
  }
}

export function hasPageAccess(
  user: SessionUser,
  page: PagePermissionKey
): boolean {
  if (page === "settings" && user.role !== "super_admin") {
    return user.allowedPages.includes("settings");
  }
  return user.allowedPages.includes(page);
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export async function requireAuth(
  allowedRoles?: UserRole[]
): Promise<{ user: SessionUser } | { error: string; status: number }> {
  const user = await getSessionUser();
  if (!user) {
    return { error: "Unauthorized. Please sign in.", status: 401 };
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return {
      error: "Forbidden. You do not have permission for this action.",
      status: 403,
    };
  }
  return { user };
}
