import { NextRequest, NextResponse } from "next/server";
import { many, one } from "@/lib/db";
import { getCurrentUser, writeAllowed } from "@/lib/auth/server";
import { getOwnChef } from "@/lib/chefs";
import { isOwnPhoto } from "@/lib/media";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// GET /api/posts?chef_id=xxx, public posts for a chef
export async function GET(req: NextRequest) {
  const chefId = req.nextUrl.searchParams.get("chef_id");
  if (!chefId || !UUID.test(chefId)) return NextResponse.json({ posts: [] });
  try {
    const posts = await many(
      "select * from posts where chef_id = $1 and is_public = true order by created_at desc limit 20", [chefId]);
    return NextResponse.json({ posts });
  } catch {
    return NextResponse.json({ posts: [] });
  }
}

const field = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) || null : null);

// POST /api/posts, create a post (signed-in chef, website cookie or app token)
export async function POST(req: NextRequest) {
  try {
    if (!writeAllowed(req)) return NextResponse.json({ error: "Please open this page from Tip a Chef." }, { status: 403 });
    const user = await getCurrentUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!(await getOwnChef(user.id))) return NextResponse.json({ error: "Set up your chef page first." }, { status: 404 });

    const body = await req.json().catch(() => null);
    const title = field(body?.title, 200);
    if (!title) return NextResponse.json({ error: "Title required" }, { status: 400 });
    const imageUrl = body?.image_url ?? null;
    if (imageUrl !== null && imageUrl !== "" && !isOwnPhoto(imageUrl, user.id)) {
      return NextResponse.json({ error: "Upload the photo again." }, { status: 400 });
    }

    const post = await one(
      `insert into posts (chef_id, title, body, post_type, ingredients, prep_time, cook_time, servings, is_public, image_url)
       values ($1, $2, $3, $4, $5, $6, $7, $8, true, $9) returning *`,
      [
        user.id,
        title,
        field(body?.body, 10_000),
        body?.post_type === "recipe" ? "recipe" : "update",
        field(body?.ingredients, 5_000),
        field(body?.prep_time, 40),
        field(body?.cook_time, 40),
        field(body?.servings, 40),
        imageUrl || null,
      ],
    );
    return NextResponse.json({ post });
  } catch (e) {
    console.error("posts create failed", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Couldn't save the post. Please try again." }, { status: 500 });
  }
}
