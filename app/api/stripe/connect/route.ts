import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { adminClient, getRequestUser } from "@/lib/supabase/user";

export const dynamic = "force-dynamic";

/**
 * Starts or resumes Stripe Express onboarding for the signed-in chef.
 * Accepts the website's cookie or the app's bearer token. Body
 * `{ "from": "app" }` sends the chef back into the app when they finish.
 */
export async function POST(request: NextRequest) {
  try {
    const user = await getRequestUser(request);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const fromApp = body?.from === "app";

    const db = adminClient();
    const { data: chef } = await db
      .from("chefs")
      .select("slug, name, stripe_account_id")
      .eq("id", user.id)
      .single();

    if (!chef) return NextResponse.json({ error: "Chef not found" }, { status: 404 });

    let accountId = chef.stripe_account_id as string | null;

    if (!accountId) {
      const account = await stripe.accounts.create({
        type: "express",
        email: user.email,
        capabilities: { card_payments: { requested: true }, transfers: { requested: true } },
        business_profile: { mcc: "5812", url: `https://tipachef.com/${chef.slug}` },
      });
      accountId = account.id;
      await db.from("chefs").update({ stripe_account_id: accountId }).eq("id", user.id);
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

    const accountLink = await stripe.accountLinks.create({
      account: accountId,
      refresh_url: fromApp ? `${appUrl}/app-return?to=connect&status=refresh` : `${appUrl}/dashboard?stripe=refresh`,
      return_url:  fromApp ? `${appUrl}/app-return?to=connect&status=done`    : `${appUrl}/dashboard?stripe=connected`,
      type: "account_onboarding",
    });

    return NextResponse.json({ url: accountLink.url });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
