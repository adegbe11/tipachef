import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Hands a finished Stripe flow back to the mobile app.
 *
 * Stripe only redirects to http(s) addresses, and the in-app browser sheet
 * only closes on the app's own scheme. This page bridges the two. Only fixed
 * destinations and known parameters pass through, so it cannot be used as an
 * open redirect.
 */
const DESTINATIONS: Record<string, string> = {
  tip: "tipachef://tip-done",
  connect: "tipachef://connect-done",
};
const PASS = ["session_id", "slug", "status"];

export function GET(request: NextRequest) {
  const url = new URL(request.url);
  const dest = DESTINATIONS[url.searchParams.get("to") ?? ""];
  if (!dest) return NextResponse.redirect(new URL("/", url), 302);

  const out = new URLSearchParams();
  for (const key of PASS) {
    const v = url.searchParams.get(key);
    if (v && /^[A-Za-z0-9_-]{1,200}$/.test(v)) out.set(key, v);
  }
  const target = out.toString() ? `${dest}?${out}` : dest;

  // A tiny page as well as the redirect header: if the app is not installed
  // the person still sees something sensible.
  return new NextResponse(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="refresh" content="0;url=${target}"><title>Tip a Chef</title><body style="font-family:-apple-system,system-ui,sans-serif;padding:40px;text-align:center"><p>Done. You can go back to the app.</p><p><a href="${target}">Open Tip a Chef</a></p></body>`,
    { status: 302, headers: { Location: target, "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } },
  );
}
