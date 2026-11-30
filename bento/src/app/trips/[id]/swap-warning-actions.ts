"use server";

import { cookies } from "next/headers";
import { NO_UNDO_COOKIE } from "./no-undo";

/** "I understand. Don't show this again": remembered in this browser. */
export async function rememberNoUndo() {
  (await cookies()).set(NO_UNDO_COOKIE, "1", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}
