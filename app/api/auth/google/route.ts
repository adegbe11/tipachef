import { cookies } from "next/headers";
import { GOOGLE_COOKIE, userForGoogle, verifyGoogleIdToken } from "@/lib/auth/google";
import { createSession, safeNext, sameOrigin, startBrowserSession } from "@/lib/auth/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };
const fail = (error: string, status: number) => Response.json({ error }, { status, headers: noStore });

/**
 * Finishes Google sign-in with the ID token Google returned to /auth/google.
 * A flow the app started ends with an app session handed back to the app.
 */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail("Please open this page from Tip a Chef.", 403);
  const jar = await cookies();
  let saved: { nonce?: string; state?: string; next?: string; app?: boolean } = {};
  try { saved = JSON.parse(jar.get(GOOGLE_COOKIE)?.value ?? "{}"); } catch { /* treated as missing */ }
  jar.set(GOOGLE_COOKIE, "", { path: "/", maxAge: 0 });
  const body = (await request.json().catch(() => null)) as { id_token?: unknown; state?: unknown } | null;
  if (!saved.nonce || !saved.state || body?.state !== saved.state || typeof body?.id_token !== "string") {
    return fail("Google sign-in timed out. Please try again.", 400);
  }
  try {
    const identity = await verifyGoogleIdToken(body.id_token, saved.nonce);
    if (!identity) return fail("Google sign-in didn't work. Please try again.", 400);
    const user = await userForGoogle(identity);
    if (!user) return fail("Google sign-in didn't work. Please try again.", 400);
    if (saved.app === true) {
      const token = await createSession(user.id, "app");
      return Response.json({ ok: true, next: `tipachef://auth?token=${encodeURIComponent(token)}` }, { headers: noStore });
    }
    await startBrowserSession(user.id);
    return Response.json({ ok: true, next: safeNext(saved.next) }, { headers: noStore });
  } catch {
    return fail("Google sign-in isn't working right now. Please try again.", 503);
  }
}
