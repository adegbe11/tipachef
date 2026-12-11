import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { adminClient, getRequestUser } from "@/lib/supabase/user";

export const dynamic = "force-dynamic";

/**
 * The signed-in chef's money as Stripe sees it, for the app's earnings screen:
 * what can be paid out now, what is still settling, what is already on its way
 * to the bank, and the next payout date. Amounts are in minor units.
 * Accepts the website's cookie or the app's bearer token.
 */
export async function GET(request: NextRequest) {
  try {
    const user = await getRequestUser(request);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data: chef } = await adminClient()
      .from("chefs")
      .select("stripe_account_id")
      .eq("id", user.id)
      .single();

    const account = chef?.stripe_account_id as string | null | undefined;
    if (!account) return NextResponse.json({ connected: false });

    const [balance, payouts] = await Promise.all([
      stripe.balance.retrieve({}, { stripeAccount: account }),
      stripe.payouts.list({ limit: 10 }, { stripeAccount: account }),
    ]);

    // One currency per chef in practice; take the account's main one.
    const currency = (balance.available[0] ?? balance.pending[0])?.currency ?? "eur";
    const sum = (list: { amount: number; currency: string }[]) =>
      list.filter((b) => b.currency === currency).reduce((n, b) => n + b.amount, 0);

    const onTheWay = payouts.data.filter((p) => p.status === "pending" || p.status === "in_transit");
    const paid = payouts.data.filter((p) => p.status === "paid");
    const next = onTheWay.map((p) => p.arrival_date).sort((a, b) => a - b)[0] ?? null;

    return NextResponse.json({
      connected: true,
      currency: currency.toUpperCase(),
      available: sum(balance.available),
      settling: sum(balance.pending),
      onTheWay: onTheWay.filter((p) => p.currency === currency).reduce((n, p) => n + p.amount, 0),
      paidOut: paid.filter((p) => p.currency === currency).reduce((n, p) => n + p.amount, 0),
      nextPayout: next ? new Date(next * 1000).toISOString() : null,
    });
  } catch (err: unknown) {
    console.error("stripe/balance failed", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
