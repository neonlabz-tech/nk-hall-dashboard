import { getDefaultPagesForRole } from "@/config/navigation";
import type { PagePermissionKey, SessionUser, UserRole } from "@/types";

export const SESSION_COOKIE_NAME = "nk_hall_session";

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET || process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error("Missing AUTH_SECRET environment variable.");
  }
  return secret;
}

interface JwtHeader {
  alg?: string;
  typ?: string;
}

interface JwtPayload extends SessionUser {
  sub?: string;
  iat?: number;
  exp: number;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function base64UrlToUint8Array(base64Url: string): Uint8Array {
  const padded = base64Url
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .padEnd(base64Url.length + ((4 - (base64Url.length % 4)) % 4), "=");
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function uint8ArrayToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function signJwtInputEdge(signingInput: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(getJwtSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuffer = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(signingInput)
  );
  return uint8ArrayToBase64Url(new Uint8Array(sigBuffer));
}

export async function verifySessionTokenEdge(
  token: string
): Promise<SessionUser | null> {
  try {
    if (!token) return null;
    const parts = token.split(".");
    if (parts.length !== 3) return null;

    const [encodedHeader, encodedPayload, signature] = parts;
    if (!encodedHeader || !encodedPayload || !signature) return null;

    const headerJson = decoder.decode(base64UrlToUint8Array(encodedHeader));
    const header = JSON.parse(headerJson) as JwtHeader;
    if (header.alg !== "HS256" || (header.typ && header.typ !== "JWT")) {
      return null;
    }

    const expectedSig = await signJwtInputEdge(
      `${encodedHeader}.${encodedPayload}`
    );
    if (!constantTimeEqual(signature, expectedSig)) {
      return null;
    }

    const payloadJson = decoder.decode(base64UrlToUint8Array(encodedPayload));
    const parsed = JSON.parse(payloadJson) as Partial<JwtPayload>;

    const nowSeconds = Math.floor(Date.now() / 1000);
    if (
      typeof parsed.exp !== "number" ||
      !Number.isFinite(parsed.exp) ||
      parsed.exp < nowSeconds
    ) {
      return null;
    }

    if (
      parsed.iat !== undefined &&
      (typeof parsed.iat !== "number" || !Number.isFinite(parsed.iat))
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

export function hasEdgePageAccess(
  user: SessionUser,
  page: PagePermissionKey
): boolean {
  if (page === "settings" && user.role !== "super_admin") {
    return user.allowedPages.includes("settings");
  }
  return user.allowedPages.includes(page);
}
