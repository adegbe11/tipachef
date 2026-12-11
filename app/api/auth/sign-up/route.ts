import { getUserRowByEmail, sameOrigin, siteOrigin } from "@/lib/auth/server";
import { hashPassword, passwordProblem } from "@/lib/auth/password";
import { EmailThrottled, sendAccountLink } from "@/lib/auth/links";
import { checkEmail } from "@/lib/email-check";
import { cleanSlug, slugProblem } from "@/lib/chefs";
import { allow, clientIp } from "@/lib/rate-limit";
import { one } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };
const fail = (error: string, status: number) => Response.json({ error }, { status, headers: noStore });
const accepted = () => Response.json({ ok: true }, { status: 202, headers: noStore });

/**
 * Makes an unconfirmed account and emails the confirm link. The chef page is
 * made after the link is opened (onboarding), with the handle picked here.
 * The answer is the same whether or not the email already has an account.
 */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail("Please open this page from Tip a Chef.", 403);
  if (!allow(`signup:${clientIp(request)}`, 10, 60 * 60 * 1000)) return fail("Too many tries. Please wait a few minutes.", 429);
  const body = (await request.json().catch(() => null)) as { email?: unknown; password?: unknown; name?: unknown; slug?: unknown } | null;

  const checked = checkEmail(typeof body?.email === "string" ? body.email : "");
  if (!checked.ok) return fail(checked.error, 400);
  const problem = passwordProblem(body?.password);
  if (problem) return fail(problem, 400);
  const name = typeof body?.name === "string" ? body.name.replace(/[<>]/g, "").trim().slice(0, 80) || null : null;
  const slug = cleanSlug(body?.slug);
  const next = slug && !slugProblem(slug) ? `/onboarding?slug=${slug}` : "/onboarding";

  try {
    const existing = await getUserRowByEmail(checked.email);
    // A confirmed account gets no email and no password change.
    if (existing?.email_confirmed_at) return accepted();
    const hash = await hashPassword(body!.password as string);
    const row = await one<{ id: string }>(
      `insert into users (email, password_hash, full_name) values ($1, $2, $3)
       on conflict (email) do update set password_hash = excluded.password_hash,
         full_name = coalesce(excluded.full_name, users.full_name), updated_at = now()
         where users.email_confirmed_at is null
       returning id`,
      [checked.email, hash, name],
    );
    if (row) await sendAccountLink({ userId: row.id, to: checked.email, purpose: "signup", origin: siteOrigin(request), next });
    return accepted();
  } catch (error) {
    if (error instanceof EmailThrottled) return fail("Please wait a few minutes before asking for another email.", 429);
    return fail("We couldn't send the email right now. Please try again shortly.", 503);
  }
}
