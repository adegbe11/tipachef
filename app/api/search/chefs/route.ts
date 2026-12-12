import { NextRequest, NextResponse } from "next/server";
import { many } from "@/lib/db";
import { LIVE_CHEF_SQL } from "@/lib/chef-live";

export const dynamic = "force-dynamic";

/** A plain "contains" pattern: % and _ in the search are matched as text. */
const like = (value: string) => `%${value.replace(/[\\%_]/g, (c) => "\\" + c)}%`;

export async function GET(req: NextRequest) {
  const q     = (req.nextUrl.searchParams.get("q")     ?? "").trim().slice(0, 100);
  const venue = (req.nextUrl.searchParams.get("venue") ?? "").trim().slice(0, 100);

  // NB: there is no `restaurant` column, the restaurant name is stored in
  // `bio` (see onboarding, which maps bio <-> restaurant).
  const where = [LIVE_CHEF_SQL, "slug is not null"];
  const params: unknown[] = [];
  if (q)     { params.push(like(q));     where.push(`name ilike $${params.length}`); }
  if (venue) { params.push(like(venue)); where.push(`bio ilike $${params.length}`); }

  try {
    const data = await many<{ id: string; name: string; slug: string; role: string | null; bio: string | null; image_url: string | null; city: string | null; available_for_hire: boolean | null }>(
      `select id, name, slug, role, bio, image_url, city, available_for_hire from chefs where ${where.join(" and ")} limit 24`,
      params,
    );
    // Remap DB columns to match client-side expectations
    const chefs = data.map((c) => ({ ...c, avatar_url: c.image_url ?? null, restaurant: c.bio ?? null }));
    return NextResponse.json({ chefs });
  } catch (error) {
    console.error("Chef search error:", error instanceof Error ? error.message : error);
    return NextResponse.json({ chefs: [] });
  }
}
