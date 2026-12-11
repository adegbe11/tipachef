import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { adminClient } from "@/lib/supabase/user";

export const dynamic = "force-dynamic";

/**
 * What a diner sees after paying: whether the payment went through and, for
 * a tip, the chef's thank-you reward. The reward is only handed out for a
 * real paid checkout on that chef's page.
 */
export async function GET(request: NextRequest) {
  const sessionId = request.nextUrl.searchParams.get("session_id") ?? "";
  const slug = (request.nextUrl.searchParams.get("slug") ?? "").toLowerCase();
  if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId) || !/^[a-z0-9-]{1,50}$/.test(slug)) {
    return NextResponse.json({ paid: false }, { status: 400 });
  }

  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    const paid = session.payment_status === "paid" && session.metadata?.chef_slug === slug;
    if (!paid) return NextResponse.json({ paid: false });

    const kind = session.metadata?.kind === "booking" ? "booking" : "tip";
    let reward: string | null = null;
    if (kind === "tip") {
      const { data } = await adminClient().from("chefs").select("tip_reward").eq("slug", slug).maybeSingle();
      reward = (data?.tip_reward as string | null) ?? null;
    }
    return NextResponse.json({ paid: true, kind, reward }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ paid: false });
  }
}
