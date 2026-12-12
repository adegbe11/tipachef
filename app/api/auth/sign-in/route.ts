import { checkPassword, sameOrigin, startBrowserSession } from "@/lib/auth/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };
const fail = (error: string, status: number) => Response.json({ error }, { status, headers: noStore });

/** Email and password sign-in for the website. */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail("Please open this page from Tip a Chef.", 403);
  const body = (await request.json().catch(() => null)) as { email?: unknown; password?: unknown } | null;
  try {
    const result = await checkPassword(body?.email, body?.password);
    if ("error" in result) return fail(result.error, result.status);
    await startBrowserSession(result.user.id);
    return Response.json({ ok: true }, { headers: noStore });
  } catch {
    return fail("Sign-in isn't working right now. Please try again.", 503);
  }
}
