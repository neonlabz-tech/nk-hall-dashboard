import { NextResponse } from "next/server";
import { getSessionUser, SESSION_COOKIE_NAME } from "@/lib/auth";
import { appendActivityLog, readDb, writeDb } from "@/lib/db";

export async function POST() {
  const user = await getSessionUser();
  if (user) {
    const db = readDb();
    appendActivityLog(
      db,
      user,
      "Auth",
      "USER_LOGOUT",
      `${user.name} signed out`,
      user.id
    );
    writeDb(db);
  }

  const response = NextResponse.json({ success: true });
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
