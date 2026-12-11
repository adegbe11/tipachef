import { NextRequest, NextResponse } from "next/server";
import { one } from "@/lib/db";
import { getCurrentUser, writeAllowed } from "@/lib/auth/server";
import { dropPhoto } from "@/lib/chefs";

export const dynamic = "force-dynamic";

// DELETE /api/posts/[id], delete a post (must own it)
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    if (!writeAllowed(req)) return NextResponse.json({ error: "Please open this page from Tip a Chef." }, { status: 403 });
    const user = await getCurrentUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!/^[0-9a-f-]{36}$/i.test(params.id)) return NextResponse.json({ error: "Post not found" }, { status: 404 });

    // chef_id = the signed-in user: a chef can only delete their own posts.
    const removed = await one<{ image_url: string | null }>(
      "delete from posts where id = $1 and chef_id = $2 returning image_url", [params.id, user.id]);
    if (removed?.image_url) await dropPhoto(removed.image_url, user.id);
    return NextResponse.json({ success: true });
  } catch (e) {
    console.error("posts delete failed", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Couldn't delete the post. Please try again." }, { status: 500 });
  }
}
