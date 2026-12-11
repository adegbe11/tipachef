import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { stripe } from "@/lib/stripe";
import { one } from "@/lib/db";
import { recordTip, recordBookingPayment } from "@/lib/payments";
import { clawBack, markPayment, refundDuplicate, returnAfterWin } from "@/lib/refunds";

export const dynamic = "force-dynamic";

/**
 * Stripe events this endpoint expects (set them on the webhook in Stripe):
 * checkout.session.completed, charge.refunded, charge.dispute.created,
 * charge.dispute.closed.
 */
function piOf(x: string | { id: string } | null | undefined): string | null {
  if (!x) return null;
  return typeof x === "string" ? x : x.id;
}

export async function POST(request: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    console.error("STRIPE_WEBHOOK_SECRET is not set");
    return NextResponse.json({ error: "Not configured" }, { status: 500 });
  }

  const body      = await request.text();
  const signature = request.headers.get("stripe-signature") ?? "";

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(body, signature, secret, undefined, Stripe.createSubtleCryptoProvider());
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        // A booking payment is not a tip. Before `kind` existed every session
        // was a tip, so a missing kind still means tip.
        if (session.metadata?.kind === "booking") {
          const recorded = await recordBookingPayment(session);
          const pi = piOf(session.payment_intent as string | Stripe.PaymentIntent | null);
          if (!recorded && pi && session.payment_status === "paid" && session.metadata?.inquiry_id) {
            // Paid twice (two tabs, or an old link): give the second one back.
            const inq = /^[0-9a-f-]{36}$/i.test(session.metadata.inquiry_id)
              ? await one<{ paid_at: Date | null; stripe_payment_id: string | null }>(
                  "select paid_at, stripe_payment_id from hire_inquiries where id = $1", [session.metadata.inquiry_id])
              : null;
            if (inq?.paid_at && inq.stripe_payment_id && inq.stripe_payment_id !== pi) await refundDuplicate(pi);
          }
        } else {
          await recordTip(session);
        }
        break;
      }

      case "charge.refunded": {
        const charge = event.data.object as Stripe.Charge;
        if (charge.amount > 0) await clawBack(charge, charge.amount_refunded / charge.amount);
        await markPayment(piOf(charge.payment_intent as string | Stripe.PaymentIntent | null), "refunded");
        break;
      }

      case "charge.dispute.created": {
        const dispute = event.data.object as Stripe.Dispute;
        const charge = await stripe.charges.retrieve(piOf(dispute.charge as string | Stripe.Charge)!);
        if (charge.amount > 0) await clawBack(charge, dispute.amount / charge.amount);
        await markPayment(piOf(charge.payment_intent as string | Stripe.PaymentIntent | null), "disputed");
        break;
      }

      case "charge.dispute.closed": {
        const dispute = event.data.object as Stripe.Dispute;
        if (dispute.status === "won") {
          const charge = await stripe.charges.retrieve(piOf(dispute.charge as string | Stripe.Charge)!);
          await returnAfterWin(charge);
        }
        break;
      }
    }
  } catch (err) {
    console.error(`Webhook ${event.type} failed`, err instanceof Error ? err.message : err);
    // 500 makes Stripe retry, which is what we want for a missed write.
    return NextResponse.json({ error: "Webhook handling failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
