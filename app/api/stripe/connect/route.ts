import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { adminClient, getRequestUser } from "@/lib/supabase/user";
import { connectStatus } from "@/lib/stripe-status";
import { TIP_LIMITS } from "@/lib/currency";

export const dynamic = "force-dynamic";

/**
 * Where the signed-in chef's payouts stand. "connected" only means an account
 * exists; tips and bookings work once chargesEnabled is true. When Stripe
 * knows the chef's currency, the chef row follows it so tips are charged in
 * the money the chef is paid out in.
 */
export async function GET(request: NextRequest) {
  try {
    const user = await getRequestUser(request);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const db = adminClient();
    const { data: chef } = await db.from("chefs").select("*").eq("id", user.id).maybeSingle();
    if (!chef) return NextResponse.json({ error: "Chef not found" }, { status: 404 });

    const status = await connectStatus(chef.stripe_account_id as string | null);
    const cur = status.defaultCurrency;
    if (status.chargesEnabled && cur && TIP_LIMITS[cur] && chef.currency !== cur) {
      // Fails quietly on a database without the currency column.
      await db.from("chefs").update({ currency: cur }).eq("id", user.id);
    }

    return NextResponse.json({
      connected: status.connected,
      chargesEnabled: status.chargesEnabled,
      payoutsEnabled: status.payoutsEnabled,
      detailsSubmitted: status.detailsSubmitted,
    });
  } catch (err: unknown) {
    console.error("stripe/connect status failed", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}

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
    console.error("stripe/connect failed", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
