import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { createServiceClient } from "@/lib/supabase/server";

import { TIP_LIMITS, chefCurrency, platformFee, tipServiceFee } from "@/lib/currency";
import { canTakePayments } from "@/lib/stripe-status";
import { allow, clientIp, TOO_MANY } from "@/lib/rate-limit";

// POST /api/tips, create Stripe Checkout session for a tip
export async function POST(request: NextRequest) {
  try {
    // Slows card testing: nobody tips more than a few times in ten minutes.
    if (!allow(`tip:${clientIp(request)}`, 6, 10 * 60 * 1000)) return NextResponse.json(TOO_MANY, { status: 429 });
    const { chefSlug, amountCents, message, tipperName, from } = await request.json();
    // The app gets sent back to itself; the website to the chef's page.
    const fromApp = from === "app";

    const normalizedSlug = typeof chefSlug === "string" ? chefSlug.trim().toLowerCase() : "";
    const normalizedAmount = Number(amountCents);
    const normalizedMessage = typeof message === "string" ? message.trim().slice(0, 500) : "";
    const normalizedTipperName = typeof tipperName === "string"
      ? tipperName.trim().slice(0, 80)
      : "Anonymous";

    if (
      !/^[a-z0-9](?:[a-z0-9-]{0,48}[a-z0-9])?$/.test(normalizedSlug) ||
      !Number.isInteger(normalizedAmount) ||
      normalizedAmount <= 0
    ) {
      return NextResponse.json({ error: "Invalid tip data" }, { status: 400 });
    }

    const supabase = await createServiceClient();
    const { data: chef } = await supabase
      .from("chefs")
      // "*" rather than a column list, so a database where the currency
      // column has not been added yet still finds the chef.
      .select("*")
      .eq("slug", normalizedSlug)
      .single();

    if (!chef) {
      return NextResponse.json({ error: "Chef not found" }, { status: 404 });
    }

    const currency = chefCurrency(chef);
    const limits = TIP_LIMITS[currency];
    if (normalizedAmount < limits.min || normalizedAmount > limits.max) {
      return NextResponse.json({ error: "Invalid tip amount" }, { status: 400 });
    }

    if (!(await canTakePayments(chef.stripe_account_id))) {
      return NextResponse.json(
        { error: "This chef is not ready to receive tips yet" },
        { status: 409 }
      );
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

    const serviceFee = tipServiceFee(currency);

    const sessionParams: Parameters<typeof stripe.checkout.sessions.create>[0] = {
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: currency.toLowerCase(),
            product_data: {
              name: `Tip for ${chef.name}`,
              description: normalizedMessage
                ? `"${normalizedMessage}"`
                : `A tip for ${chef.name ?? "this chef"} via Tip a Chef`,
            },
            unit_amount: normalizedAmount,
          },
          quantity: 1,
        },
        {
          price_data: {
            currency: currency.toLowerCase(),
            product_data: { name: "Service fee" },
            unit_amount: serviceFee,
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      success_url: fromApp
        ? `${appUrl}/app-return?to=tip&slug=${normalizedSlug}&session_id={CHECKOUT_SESSION_ID}`
        : `${appUrl}/${normalizedSlug}?tip=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: fromApp
        ? `${appUrl}/app-return?to=tip&slug=${normalizedSlug}&status=cancelled`
        : `${appUrl}/${normalizedSlug}`,
      metadata: {
        kind:        "tip",
        chef_id:     chef.id,
        chef_slug:   normalizedSlug,
        currency,
        tip_cents:   String(normalizedAmount),
        message:     normalizedMessage,
        tipper_name: normalizedTipperName || "Anonymous",
      },
    };

    // The chef receives 95% of the tip. We keep 5% of the tip plus the
    // diner's service fee, which covers the card costs.
    const platformFeeCents = platformFee(normalizedAmount) + serviceFee;
    sessionParams.payment_intent_data = {
      application_fee_amount: platformFeeCents,
      transfer_data: { destination: chef.stripe_account_id },
    };

    const session = await stripe.checkout.sessions.create(sessionParams);
    return NextResponse.json({ url: session.url });
  } catch (err: unknown) {
    console.error("Tip checkout failed", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Could not start the payment. Please try again." }, { status: 500 });
  }
}
