import crypto from "crypto";
import { cookies } from "next/headers";
import { getDefaultPagesForRole } from "@/config/navigation";
import type { PagePermissionKey, SessionUser, UserRole } from "@/types";

export const SESSION_COOKIE_NAME = "nk_hall_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getSessionSecret(): string {
  const secret = process.env.JWT_SECRET || process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error("Missing AUTH_SECRET environment variable.");
  }
  return secret;
}

function getPasswordSecret(): string {
  const secret = process.env.PASSWORD_SECRET || process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error("Missing PASSWORD_SECRET or AUTH_SECRET environment variable.");
  }
  return secret;
}

export function hashPassword(password: string): string {
  return crypto
    .createHmac("sha256", getPasswordSecret())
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

interface JwtHeader {
  alg: "HS256";
  typ: "JWT";
}

interface JwtPayload extends SessionUser {
  sub: string;
  iat: number;
  exp: number;
}

export function signSessionToken(user: SessionUser): string {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const header: JwtHeader = { alg: "HS256", typ: "JWT" };
  const payload: JwtPayload = {
    ...user,
    sub: user.id,
    iat: nowSeconds,
    exp: nowSeconds + SESSION_TTL_SECONDS,
  };

  const encodedHeader = Buffer.from(JSON.stringify(header)).toString(
    "base64url"
  );
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString(
    "base64url"
  );
  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const signature = crypto
    .createHmac("sha256", getSessionSecret())
    .update(signingInput)
    .digest("base64url");

  return `${signingInput}.${signature}`;
}

export function verifySessionToken(token: string): SessionUser | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [encodedHeader, encodedPayload, signature] = parts;
    if (!encodedHeader || !encodedPayload || !signature) return null;

    const header = JSON.parse(
      Buffer.from(encodedHeader, "base64url").toString("utf-8")
    ) as Partial<JwtHeader>;
    if (header.alg !== "HS256" || (header.typ && header.typ !== "JWT")) {
      return null;
    }

    const expectedSig = crypto
      .createHmac("sha256", getSessionSecret())
      .update(`${encodedHeader}.${encodedPayload}`)
      .digest("base64url");

    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expectedSig);
    if (
      sigBuf.length !== expBuf.length ||
      !crypto.timingSafeEqual(sigBuf, expBuf)
    ) {
      return null;
    }

    const parsed = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf-8")
    ) as Partial<JwtPayload>;

    if (
      typeof parsed.exp !== "number" ||
      !Number.isFinite(parsed.exp) ||
      parsed.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }

    const userId = parsed.id || parsed.sub;
    if (!userId || !parsed.username || !parsed.role) {
      return null;
    }

    const role: UserRole =
      parsed.role === "super_admin" ? "super_admin" : "admin_owner";

    return {
      id: userId,
      name: parsed.name || parsed.username,
      username: parsed.username,
      email: parsed.email || "",
      role,
      allowedPages:
        Array.isArray(parsed.allowedPages) && parsed.allowedPages.length > 0
          ? (parsed.allowedPages as PagePermissionKey[])
          : getDefaultPagesForRole(role),
    };
  } catch {
    return null;
  }
}

export function hasPageAccess(
  user: SessionUser,
  page: PagePermissionKey
): boolean {
  if (user.role === "super_admin") {
    return true;
  }
  if (page === "settings") {
    return false;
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

export async function requirePageAccess(
  page: PagePermissionKey
): Promise<{ user: SessionUser } | { error: string; status: number }> {
  const user = await getSessionUser();
  if (!user) {
    return { error: "Unauthorized. Please sign in.", status: 401 };
  }
  if (!hasPageAccess(user, page)) {
    return {
      error: "Forbidden. You do not have permission for this action.",
      status: 403,
    };
  }
  return { user };
}
