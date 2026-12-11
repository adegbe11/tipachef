import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { one, query } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/server";
import { LIVE_CHEF_SQL } from "@/lib/chef-live";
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
    const user = await getCurrentUser(request);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const chef = await one<{ stripe_account_id: string | null; currency: string | null }>(
      `select stripe_account_id, currency from chefs where id = $1 and ${LIVE_CHEF_SQL}`, [user.id]);
    if (!chef) return NextResponse.json({ error: "Chef not found" }, { status: 404 });

    const status = await connectStatus(chef.stripe_account_id);
    const cur = status.defaultCurrency;
    if (status.chargesEnabled && cur && TIP_LIMITS[cur] && chef.currency !== cur) {
      await query("update chefs set currency = $2, updated_at = now() where id = $1", [user.id, cur]);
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
    const user = await getCurrentUser(request);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const fromApp = body?.from === "app";

    const chef = await one<{ slug: string | null; name: string | null; stripe_account_id: string | null }>(
      `select slug, name, stripe_account_id from chefs where id = $1 and ${LIVE_CHEF_SQL}`, [user.id]);

    if (!chef) return NextResponse.json({ error: "Chef not found" }, { status: 404 });

    let accountId = chef.stripe_account_id;

    if (!accountId) {
      const account = await stripe.accounts.create({
        type: "express",
        email: user.email,
        capabilities: { card_payments: { requested: true }, transfers: { requested: true } },
        business_profile: { mcc: "5812", url: `https://tipachef.com/${chef.slug}` },
      });
      accountId = account.id;
      // Only the first account sticks: a second click racing this one reuses it.
      const saved = await one<{ stripe_account_id: string }>(
        `update chefs set stripe_account_id = coalesce(stripe_account_id, $2), updated_at = now()
          where id = $1 returning stripe_account_id`, [user.id, accountId]);
      if (saved?.stripe_account_id) accountId = saved.stripe_account_id;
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
