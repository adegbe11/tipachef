import { createSession } from "@/lib/auth/server";
import { userForApple, verifyAppleIdToken } from "@/lib/auth/apple";
import { appAccount, ensureChef } from "../../_lib/chef";
import { fail, json, readBody } from "../../_lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const FAILED = "Apple sign-in did not finish. Try again.";

// Sign in with Apple from the iPhone app. The app sends Apple's identity token
// (and the name, which Apple shares only the first time). Makes the chef row
// on first sign-in, holding the handle chosen during onboarding if given.
export async function POST(request: Request) {
  const body = await readBody(request);
  const identityToken = typeof body.identityToken === "string" ? body.identityToken : "";
  if (!identityToken) return fail(FAILED);
  try {
    // A malformed token throws while being read: that is a failed sign-in, not an outage.
    const identity = await verifyAppleIdToken(identityToken).catch(() => null);
    if (!identity) return fail(FAILED);
    const fullName = typeof body.fullName === "string" ? body.fullName.replace(/[<>]/g, "").trim().slice(0, 80) || null : null;
    const user = await userForApple(identity, fullName);
    if (!user) return fail(FAILED);
    const slug = await ensureChef(user, { slug: body.slug, name: body.name || fullName, city: body.city });
    const token = await createSession(user.id, "app");
    return json({ token, user: appAccount(user, slug) });
  } catch (err) {
    console.error("app apple sign-in failed", err instanceof Error ? err.message : err);
    return fail("Sign in is not available right now. Please try again later.", 503);
  }
}
