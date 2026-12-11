import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase-server";
import { LIVE_CHEFS } from "@/lib/chef-live";

export async function GET(req: NextRequest) {
  const q     = req.nextUrl.searchParams.get("q")     ?? "";
  const venue = req.nextUrl.searchParams.get("venue") ?? "";

  const supabase = createServerClient();

  // NB: production schema has no `restaurant` column, the restaurant name is
  // stored in `bio` (see onboarding, which maps bio <-> restaurant).
  let query = supabase
    .from("chefs")
    .select("id, name, slug, role, bio, image_url, city, available_for_hire")
    .or(LIVE_CHEFS);

  if (q.trim())     query = query.ilike("name", `%${q.trim()}%`);
  if (venue.trim()) query = query.ilike("bio", `%${venue.trim()}%`);

  const { data, error } = await query.limit(24);

  if (error) {
    console.error("Chef search error:", error.message);
    return NextResponse.json({ chefs: [] });
  }

  // Remap DB columns to match client-side expectations
  const chefs = (data ?? []).map(c => {
    const r = c as unknown as Record<string, unknown>;
    return { ...c, avatar_url: r.image_url ?? null, restaurant: r.bio ?? null };
  });
  return NextResponse.json({ chefs });
}
