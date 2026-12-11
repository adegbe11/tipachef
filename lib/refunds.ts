import type Stripe from "stripe";
import { query } from "./db";
import { stripe } from "./stripe";

/**
 * Money going back to a diner.
 *
 * Tips and bookings are destination charges: the chef gets the payment and
 * we collect our 5% back. When a payment is refunded from the Stripe
 * dashboard, or a diner disputes it, the money leaves our balance. These
 * helpers take the chef's share back so the chef, not the platform, returns
 * what they were paid. Each call tops up to the right total, so running it
 * twice for the same event does nothing more.
 */

function idOf(x: string | { id: string } | null | undefined): string | null {
  if (!x) return null;
  return typeof x === "string" ? x : x.id;
}

/** Takes back `fraction` of the chef's share of a charge, net of our fee. */
export async function clawBack(charge: Stripe.Charge, fraction: number): Promise<void> {
  const f = Math.max(0, Math.min(1, fraction));
  const transferId = idOf(charge.transfer as string | Stripe.Transfer | null);
  if (transferId) {
    const t = await stripe.transfers.retrieve(transferId);
    const want = Math.round(t.amount * f) - t.amount_reversed;
    if (want > 0) await stripe.transfers.createReversal(transferId, { amount: want });
  }
  const feeId = idOf(charge.application_fee as string | Stripe.ApplicationFee | null);
  if (feeId) {
    const fee = await stripe.applicationFees.retrieve(feeId);
    const want = Math.round(fee.amount * f) - fee.amount_refunded;
    if (want > 0) await stripe.applicationFees.createRefund(feeId, { amount: want });
  }
}

/** Pays a chef back after we win a dispute we had clawed back for. */
export async function returnAfterWin(charge: Stripe.Charge): Promise<void> {
  const transferId = idOf(charge.transfer as string | Stripe.Transfer | null);
  if (!transferId) return;
  const t = await stripe.transfers.retrieve(transferId);
  const destination = idOf(t.destination as string | Stripe.Account | null);
  if (!destination || t.amount_reversed <= 0) return;
  const feeId = idOf(charge.application_fee as string | Stripe.ApplicationFee | null);
  const fee = feeId ? await stripe.applicationFees.retrieve(feeId) : null;
  const net = t.amount_reversed - (fee ? fee.amount_refunded : 0);
  if (net <= 0) return;
  await stripe.transfers.create(
    { amount: net, currency: t.currency, destination, metadata: { reason: "dispute_won", charge: charge.id } },
    { idempotencyKey: `dispute-won-${charge.id}` },
  );
}

/** Marks the tip or booking behind a payment as refunded or disputed. */
export async function markPayment(
  paymentIntentId: string | null,
  what: "refunded" | "disputed",
): Promise<void> {
  if (!paymentIntentId) return;
  if (what === "refunded") {
    await query("update tips set refunded_at = now(), updated_at = now() where stripe_payment_id = $1", [paymentIntentId]);
    await query("update hire_inquiries set refunded_at = now(), status = 'closed' where stripe_payment_id = $1", [paymentIntentId]);
  } else {
    await query("update tips set disputed_at = now(), updated_at = now() where stripe_payment_id = $1", [paymentIntentId]);
  }
}

/** Refunds a second payment for a booking that was already paid. */
export async function refundDuplicate(paymentIntentId: string): Promise<void> {
  await stripe.refunds.create(
    { payment_intent: paymentIntentId, reverse_transfer: true, refund_application_fee: true, reason: "duplicate" },
    { idempotencyKey: `dup-${paymentIntentId}` },
  );
}
