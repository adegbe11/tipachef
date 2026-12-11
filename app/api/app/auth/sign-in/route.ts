import { checkPassword, createSession } from "@/lib/auth/server";
import { appAccount, ensureChef } from "../../_lib/chef";
import { fail, json, readBody } from "../../_lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// App sign-in with email and password. Returns a session token the app keeps
// in the Keychain and sends as Bearer. Failed tries are limited per address.
export async function POST(request: Request) {
  const body = await readBody(request);
  try {
    const result = await checkPassword(body.email, body.password);
    if ("error" in result) return fail(result.error, result.status);
    // Covers accounts confirmed by email: their chef row is made on first sign-in.
    const slug = await ensureChef(result.user);
    const token = await createSession(result.user.id, "app");
    return json({ token, user: appAccount(result.user, slug) });
  } catch (err) {
    console.error("app sign-in failed", err instanceof Error ? err.message : err);
    return fail("Sign in is not available right now. Please try again later.", 503);
  }
}
