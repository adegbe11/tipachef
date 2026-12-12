import { getUserRowByEmail, safeNext, sameOrigin, siteOrigin } from "@/lib/auth/server";
import { EmailThrottled, sendAccountLink } from "@/lib/auth/links";
import { checkEmail } from "@/lib/email-check";
import { allow, clientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };
const fail = (error: string, status: number) => Response.json({ error }, { status, headers: noStore });

/** Emails a sign-in link or a password reset link. Never says whether the email has an account. */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail("Please open this page from Tip a Chef.", 403);
  if (!allow(`link:${clientIp(request)}`, 10, 60 * 60 * 1000)) return fail("Too many tries. Please wait a few minutes.", 429);
  const body = (await request.json().catch(() => null)) as { email?: unknown; purpose?: unknown; next?: unknown } | null;
  const purpose = body?.purpose === "reset" ? "reset" : body?.purpose === "magic" ? "magic" : null;
  if (!purpose) return fail("Please check your request.", 400);
  const checked = checkEmail(typeof body?.email === "string" ? body.email : "");
  if (!checked.ok) return fail(checked.error, 400);

  try {
    const user = await getUserRowByEmail(checked.email);
    if (user) {
      const next = purpose === "reset" ? "/reset-password" : safeNext(body?.next);
      await sendAccountLink({ userId: user.id, to: checked.email, purpose, origin: siteOrigin(request), next });
    }
    return Response.json({ ok: true }, { status: 202, headers: noStore });
  } catch (error) {
    if (error instanceof EmailThrottled) return fail("Please wait a few minutes before asking for another email.", 429);
    return fail("We couldn't send the email right now. Please try again shortly.", 503);
  }
}
