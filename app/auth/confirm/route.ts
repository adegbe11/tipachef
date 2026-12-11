import { NextRequest, NextResponse } from "next/server";
import { getUserRowByEmail, redeemEmailToken, safeNext, siteOrigin, startBrowserSession } from "@/lib/auth/server";
import { query } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Every account email link lands here: ?t=<one-time token>&next=<path on this site>. */
export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("t");
  let next = safeNext(request.nextUrl.searchParams.get("next"));
  let error: string | null = "This link has expired or was already used. Ask for a new one.";

  if (token) {
    try {
      const used = await redeemEmailToken(token);
      if (used?.purpose === "email_change" && used.new_email) {
        const taken = await getUserRowByEmail(used.new_email);
        if (taken && taken.id !== used.user_id) error = "That email already has an account.";
        else {
          await query("update users set email = $2, email_confirmed_at = now(), updated_at = now() where id = $1", [used.user_id, used.new_email]);
          await startBrowserSession(used.user_id);
          next = "/dashboard";
          error = null;
        }
      } else if (used) {
        // Opening the emailed link proves the inbox. A password set on a never-confirmed
        // account by someone else typing this email at sign-up is dropped, unless this is
        // that sign-up's own link.
        await query(
          `update users set password_hash = case when email_confirmed_at is null and $2 <> 'signup' then null else password_hash end,
             email_confirmed_at = coalesce(email_confirmed_at, now()), updated_at = now() where id = $1`,
          [used.user_id, used.purpose]);
        await startBrowserSession(used.user_id);
        if (used.purpose === "reset") next = "/reset-password";
        error = null;
      }
    } catch {
      error = "Sign-in isn't working right now. Please try again.";
    }
  }

  const requestOrigin = request.nextUrl.origin;
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(request.nextUrl.hostname);
  const destination = new URL(error ? "/login" : next, local ? requestOrigin : siteOrigin(request));
  if (error) destination.searchParams.set("error", error);
  return NextResponse.redirect(destination, 303);
}
