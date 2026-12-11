import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { GOOGLE_COOKIE, googleClientId } from "@/lib/auth/google";
import { safeNext, siteOrigin } from "@/lib/auth/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Starts Google sign-in: keeps a nonce in an httpOnly cookie and sends the
 * browser to Google. The website gets Google's URL as JSON; with ?app=1 (the
 * mobile app opening a browser) this redirects straight to Google.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const fromApp = url.searchParams.get("app") === "1";
  const clientId = googleClientId();
  if (!clientId) {
    return fromApp
      ? new NextResponse("Google sign-in is not available.", { status: 503 })
      : Response.json({ error: "Google sign-in is not available." }, { status: 503 });
  }
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  const origin = local ? url.origin : siteOrigin(request);
  const nonce = randomBytes(24).toString("base64url");
  const state = randomBytes(16).toString("base64url");
  const next = safeNext(url.searchParams.get("next"));

  const google = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  google.searchParams.set("client_id", clientId);
  google.searchParams.set("redirect_uri", `${origin}/auth/google`);
  google.searchParams.set("response_type", "id_token");
  google.searchParams.set("scope", "openid email profile");
  google.searchParams.set("nonce", nonce);
  google.searchParams.set("state", state);
  google.searchParams.set("prompt", "select_account");

  const response = fromApp
    ? NextResponse.redirect(google.toString(), 302)
    : NextResponse.json({ url: google.toString() }, { headers: { "Cache-Control": "no-store" } });
  response.cookies.set(GOOGLE_COOKIE, JSON.stringify({ nonce, state, next, app: fromApp }), {
    httpOnly: true, secure: !local, sameSite: "lax", path: "/", maxAge: 600,
  });
  return response;
}
