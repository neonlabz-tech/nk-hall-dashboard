import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SIDEBAR_NAV_ITEMS } from "@/config/navigation";
import {
  SESSION_COOKIE_NAME,
  hasEdgePageAccess,
  verifySessionTokenEdge,
} from "@/lib/session-token";
import type { PagePermissionKey } from "@/types";

const PUBLIC_PATHS = ["/login", "/api/auth/login", "/api/public"];

function resolveRequiredPageKey(pathname: string): PagePermissionKey | null {
  if (pathname === "/") {
    return "overview";
  }

  for (const item of SIDEBAR_NAV_ITEMS) {
    if (item.href === "/") continue;
    if (pathname === item.href || pathname.startsWith(`${item.href}/`)) {
      return item.key;
    }
  }

  return null;
}

function unauthorizedResponse(request: NextRequest, clearCookie: boolean) {
  const { pathname } = request.nextUrl;
  const response = pathname.startsWith("/api/")
    ? NextResponse.json(
        { error: "Unauthorized. Please sign in." },
        { status: 401 }
      )
    : (() => {
        const loginUrl = new URL("/login", request.url);
        loginUrl.searchParams.set("redirect", pathname);
        return NextResponse.redirect(loginUrl);
      })();

  if (clearCookie) {
    response.cookies.delete(SESSION_COOKIE_NAME);
  }
  return response;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/images") ||
    pathname === "/favicon.ico" ||
    PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))
  ) {
    return NextResponse.next();
  }

  const sessionCookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!sessionCookie) {
    return unauthorizedResponse(request, false);
  }

  const user = await verifySessionTokenEdge(sessionCookie);
  if (!user) {
    return unauthorizedResponse(request, true);
  }

  const requiredPage = resolveRequiredPageKey(pathname);
  if (requiredPage && !hasEdgePageAccess(user, requiredPage)) {
    const firstAllowed = SIDEBAR_NAV_ITEMS.find((item) =>
      hasEdgePageAccess(user, item.key)
    );
    if (firstAllowed && firstAllowed.href !== pathname) {
      return NextResponse.redirect(new URL(firstAllowed.href, request.url));
    }
    const loginUrl = new URL("/login", request.url);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
