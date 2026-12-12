import { getCurrentUser, writeAllowed } from "@/lib/auth/server";
import { checkChefPatch, ensureChef, getOwnChef, updateOwnChef } from "@/lib/chefs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };
const fail = (error: string, status: number) => Response.json({ error }, { status, headers: noStore });

/** The signed-in chef's own profile, or null when it hasn't been made yet. */
export async function GET(request: Request) {
  const user = await getCurrentUser(request);
  if (!user) return fail("Sign in again to continue.", 401);
  try {
    return Response.json({ chef: await getOwnChef(user.id) }, { headers: noStore });
  } catch {
    return fail("Couldn't load your profile. Please try again.", 503);
  }
}

/** Makes the chef profile on first sign-in, with the handle picked at sign-up when it's free. */
export async function POST(request: Request) {
  if (!writeAllowed(request)) return fail("Please open this page from Tip a Chef.", 403);
  const user = await getCurrentUser(request);
  if (!user) return fail("Sign in again to continue.", 401);
  if (!user.email_confirmed_at) return fail("Confirm your email first. The link is in your inbox.", 403);
  const body = (await request.json().catch(() => null)) as { slug?: unknown } | null;
  try {
    const chef = await ensureChef(user, body?.slug);
    if (!chef) return fail("Couldn't set up your page. Please try again.", 409);
    return Response.json({ chef }, { headers: noStore });
  } catch {
    return fail("Couldn't set up your page. Please try again.", 503);
  }
}

/** Saves changes to the signed-in chef's own profile. Server-managed fields are refused. */
export async function PATCH(request: Request) {
  if (!writeAllowed(request)) return fail("Please open this page from Tip a Chef.", 403);
  const user = await getCurrentUser(request);
  if (!user) return fail("Sign in again to continue.", 401);
  const body = await request.json().catch(() => null);
  const checked = checkChefPatch(body, user.id);
  if ("error" in checked) return fail(checked.error, 400);
  try {
    const chef = await updateOwnChef(user.id, checked.patch);
    if (!chef) return fail("Profile not found.", 404);
    return Response.json({ chef }, { headers: noStore });
  } catch {
    return fail("Couldn't save. Please try again.", 503);
  }
}
