import { NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import { stripe } from "@/lib/stripe";
import { adminClient } from "@/lib/supabase/user";
import { recordTip, recordBookingPayment } from "@/lib/payments";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const body      = await request.text();
  const signature = request.headers.get("stripe-signature") ?? "";

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    try {
      // A booking payment is not a tip. Before `kind` existed every session
      // was a tip, so a missing kind still means tip.
      if (session.metadata?.kind === "booking") {
        await recordBookingPayment(adminClient(), session);
      } else {
        await recordTip(adminClient(), session);
      }
    } catch (err) {
      console.error("Webhook persistence failed", err instanceof Error ? err.message : err);
      // 500 makes Stripe retry, which is what we want for a missed write.
      return NextResponse.json({ error: "Webhook persistence failed" }, { status: 500 });
    }
  }

  return NextResponse.json({ received: true });
}
