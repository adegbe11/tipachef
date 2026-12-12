import { getCurrentUser } from "@/lib/auth/server";
import { many } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };

/** The signed-in chef's own posts, public or not. */
export async function GET(request: Request) {
  const user = await getCurrentUser(request);
  if (!user) return Response.json({ error: "Sign in again to continue." }, { status: 401, headers: noStore });
  try {
    const posts = await many("select * from posts where chef_id = $1 order by created_at desc limit 50", [user.id]);
    return Response.json({ posts }, { headers: noStore });
  } catch {
    return Response.json({ error: "Couldn't load your posts. Please try again." }, { status: 503, headers: noStore });
  }
}
