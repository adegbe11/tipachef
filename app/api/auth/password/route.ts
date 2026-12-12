import { currentSessionToken, endAllSessions, getCurrentUser, sameOrigin } from "@/lib/auth/server";
import { hashPassword, passwordProblem } from "@/lib/auth/password";
import { query } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };
const fail = (error: string, status: number) => Response.json({ error }, { status, headers: noStore });

/** Sets a new password for the signed-in account and signs out every other browser and app. */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail("Please open this page from Tip a Chef.", 403);
  const user = await getCurrentUser(request);
  if (!user) return fail("Sign in again to continue.", 401);
  const body = (await request.json().catch(() => null)) as { password?: unknown } | null;
  const problem = passwordProblem(body?.password);
  if (problem) return fail(problem, 400);
  try {
    await query(
      "update users set password_hash = $2, email_confirmed_at = coalesce(email_confirmed_at, now()), updated_at = now() where id = $1",
      [user.id, await hashPassword(body!.password as string)],
    );
    await endAllSessions(user.id, await currentSessionToken());
    return Response.json({ ok: true }, { headers: noStore });
  } catch {
    return fail("Couldn't save your password. Please try again.", 503);
  }
}
