import { getUserRowByEmail, siteOrigin } from "@/lib/auth/server";
import { hashPassword, passwordProblem } from "@/lib/auth/password";
import { EmailThrottled, sendAccountLink } from "@/lib/auth/links";
import { checkEmail } from "@/lib/email-check";
import { one, query } from "@/lib/db";
import { allow, clientIp } from "@/lib/rate-limit";
import { handleFree, handleProblem, normaliseHandle } from "../../_lib/chef";
import { fail, json, readBody } from "../../_lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * App sign-up. Makes the account unconfirmed and emails a confirm link.
 * The answer is the same whether or not the email already has an account,
 * so nobody can use this to find out who has one.
 *
 * The chosen handle is held on a chef row straight away. Public pages leave
 * out chefs whose email is not confirmed yet.
 */
export async function POST(request: Request) {
  if (!allow(`app-sign-up:${clientIp(request)}`, 10, 15 * 60 * 1000)) return fail("Too many tries. Wait a few minutes and try again.", 429);

  const body = await readBody(request);
  const checked = checkEmail(typeof body.email === "string" ? body.email : "");
  if (!checked.ok) return fail(checked.error);
  if (checked.email.length > 254) return fail("Enter a full email address, like name@gmail.com.");
  const problem = passwordProblem(body.password);
  if (problem) return fail(problem);

  const slug = typeof body.slug === "string" && body.slug.trim() ? normaliseHandle(body.slug) : null;
  if (slug) {
    const bad = handleProblem(slug);
    if (bad) return fail(bad);
  }
  const name = typeof body.name === "string" ? body.name.replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 80) : "";
  const city = typeof body.city === "string" ? body.city.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) : "";

  const accepted = json({ confirm: true });
  try {
    const email = checked.email.toLowerCase();
    const existing = await getUserRowByEmail(email);
    if (slug && !(await handleFree(slug, existing?.id))) return fail(`@${slug} is already taken.`);

    // A confirmed account gets no email and no password change.
    if (existing?.email_confirmed_at) return accepted;

    const hash = await hashPassword(body.password as string);
    const row = await one<{ id: string }>(
      `insert into users (email, password_hash, full_name) values ($1, $2, $3)
       on conflict (email) do update set password_hash = excluded.password_hash, updated_at = now()
         where users.email_confirmed_at is null
       returning id`,
      [email, hash, name || null],
    );
    if (!row) return accepted;

    if (slug) {
      // Nobody has signed in to an unconfirmed account, so its handle can still change.
      await query(
        `insert into chefs (id, slug, name, city) values ($1, $2, $3, $4)
         on conflict (id) do update set slug = excluded.slug, name = excluded.name, city = coalesce(excluded.city, chefs.city), updated_at = now()`,
        [row.id, slug, name, city || null],
      ).catch((err: { code?: string }) => {
        // Taken a moment ago by someone else: the handle is picked again on first sign-in.
        if (err?.code !== "23505") throw err;
      });
    }

    await sendAccountLink({ userId: row.id, to: email, purpose: "signup", origin: siteOrigin(request), next: "/onboarding" });
    return accepted;
  } catch (err) {
    if (err instanceof EmailThrottled) return fail("Too many emails. Try again in an hour.", 429);
    console.error("app sign-up failed", err instanceof Error ? err.message : err);
    return fail("Sign up is not available right now. Please try again later.", 503);
  }
}
