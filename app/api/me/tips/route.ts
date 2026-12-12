import { getCurrentUser } from "@/lib/auth/server";
import { many } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };

/** The signed-in chef's latest tips. */
export async function GET(request: Request) {
  const user = await getCurrentUser(request);
  if (!user) return Response.json({ error: "Sign in again to continue." }, { status: 401, headers: noStore });
  try {
    const tips = await many(
      `select id, amount_cents, currency, message, tipper_name, is_anonymous, status, created_at, refunded_at, disputed_at
         from tips where chef_id = $1 order by created_at desc limit 200`,
      [user.id],
    );
    return Response.json({ tips }, { headers: noStore });
  } catch {
    return Response.json({ error: "Couldn't load your tips. Please try again." }, { status: 503, headers: noStore });
  }
}
