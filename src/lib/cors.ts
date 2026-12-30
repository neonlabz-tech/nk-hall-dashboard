import { NextResponse } from "next/server";

export function getCorsHeaders(origin?: string | null): Record<string, string> {
  const allowedOrigin = process.env.PUBLIC_WEBSITE_ORIGIN || origin || "*";
  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Accept",
    "Access-Control-Max-Age": "86400",
  };
}

export function corsJson(
  data: unknown,
  init: { status?: number; origin?: string | null } = {}
) {
  return NextResponse.json(data, {
    status: init.status ?? 200,
    headers: getCorsHeaders(init.origin),
  });
}

export function corsPreflight(request: Request) {
  const origin = request.headers.get("origin");
  return new NextResponse(null, {
    status: 204,
    headers: getCorsHeaders(origin),
  });
}
