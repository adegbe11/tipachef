import { NextRequest, NextResponse } from "next/server";
import { cleanSlug, slugAvailable } from "@/lib/chefs";

export const dynamic = "force-dynamic";

// GET /api/chefs?slug=marcus, check slug availability
export async function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get("slug") ?? "";
  const slug = cleanSlug(raw);
  if (!slug || slug !== raw.trim().toLowerCase()) return NextResponse.json({ available: false });
  try {
    return NextResponse.json({ available: await slugAvailable(slug) }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ available: false });
  }
}
