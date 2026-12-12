import type Stripe from "stripe";
import { one, query } from "./db";
import { notifyChef } from "./push";
import { formatMinor } from "./currency";
import { sendEmail, chefEmail, firstName } from "./email";

/**
 * Turning a paid Stripe Checkout session into rows.
 *
 * The webhook and the review endpoint can both reach a session first, so
 * every write here is idempotent: the unique stripe_payment_id decides.
 */

function paymentIntentId(session: Stripe.Checkout.Session): string | null {
  const pi = session.payment_intent;
  if (!pi) return null;
  return typeof pi === "string" ? pi : pi.id;
}

export type RecordedTip = { id: string; chefId: string };

export async function recordTip(session: Stripe.Checkout.Session): Promise<RecordedTip | null> {
  const md = session.metadata ?? {};
  const paymentId = paymentIntentId(session);
  if (!md.chef_id || !paymentId || session.payment_status !== "paid") return null;

  const existing = await one<{ id: string }>("select id from tips where stripe_payment_id = $1", [paymentId]);
  if (existing) return { id: existing.id, chefId: md.chef_id };

  // The tip itself, without the diner's service fee. Older sessions have no
  // tip_cents and no fee, so the total is the tip.
  const amount = Number(md.tip_cents) > 0 ? Number(md.tip_cents) : (session.amount_total ?? 0);
  const tipper = md.tipper_name || "Anonymous";
  // "on conflict do nothing": when the other caller won the race, the row is there now.
  const data = await one<{ id: string }>(
    `insert into tips (chef_id, amount_cents, message, tipper_name, stripe_payment_id)
     values ($1, $2, $3, $4, $5)
     on conflict (stripe_payment_id) do nothing
     returning id`,
    [md.chef_id, amount, md.message || null, tipper, paymentId],
  );
  if (!data) {
    const again = await one<{ id: string }>("select id from tips where stripe_payment_id = $1", [paymentId]);
    return again ? { id: again.id, chefId: md.chef_id } : null;
  }

  await notifyChef(
    md.chef_id,
    "tips",
    "New tip",
    `${tipper} tipped you ${formatMinor(amount, session.currency ?? "eur")}${md.message ? `: "${md.message.slice(0, 80)}"` : ""}`,
    { kind: "tip" },
  );
  return { id: data.id, chefId: md.chef_id };
}

/** Marks a quoted booking paid. Returns false when there was nothing to mark. */
export async function recordBookingPayment(session: Stripe.Checkout.Session): Promise<boolean> {
  const md = session.metadata ?? {};
  const paymentId = paymentIntentId(session);
  if (!md.inquiry_id || !/^[0-9a-f-]{36}$/i.test(md.inquiry_id) || !paymentId || session.payment_status !== "paid") return false;

  const data = await one<{ id: string; chef_id: string; name: string; email: string; event_type: string | null; event_date: string | null }>(
    `update hire_inquiries set paid_cents = $2, paid_at = now(), stripe_payment_id = $3, status = 'booked'
      where id = $1 and paid_at is null
      returning id, chef_id, name, email, event_type, event_date`,
    [md.inquiry_id, session.amount_total ?? 0, paymentId],
  );
  if (!data) return false;

  // Block the day so the public calendar stops offering it.
  if (data.event_date && /^\d{4}-\d{2}-\d{2}$/.test(data.event_date)) {
    await query(
      `insert into chef_availability (chef_id, day, reason) values ($1, $2, 'booked')
       on conflict (chef_id, day) do update set reason = excluded.reason`,
      [data.chef_id, data.event_date],
    ).catch((e) => console.error("Availability block failed", e instanceof Error ? e.message : e));
  }

  await notifyChef(
    data.chef_id,
    "bookings",
    "Booking paid",
    `${data.name} paid ${formatMinor(session.amount_total ?? 0, session.currency ?? "eur")}`,
    { kind: "booking", inquiry_id: data.id },
  );

  const paid = formatMinor(session.amount_total ?? 0, session.currency ?? "eur");
  const chef = await one<{ name: string | null; slug: string | null }>("select name, slug from chefs where id = $1", [data.chef_id]);
  const chefName = chef?.name ?? chef?.slug ?? "your chef";
  const what = `${data.event_type || "booking"}${data.event_date ? ` on ${data.event_date}` : ""}`;
  const to = await chefEmail(data.chef_id);
  await Promise.all([
    sendEmail({
      to: data.email,
      replyTo: to,
      subject: `Booked with ${chefName}`,
      text: `Hi ${firstName(data.name)},\n\nYou paid ${paid} and your ${what} with ${chefName} is booked. Reply to this email to reach them.`,
    }),
    to
      ? sendEmail({
          to,
          replyTo: data.email,
          subject: `${data.name} paid ${paid}`,
          text: `${data.name} paid ${paid} for the ${what}. The date is now blocked on your calendar. Reply to this email to write to ${firstName(data.name)}.`,
        })
      : Promise.resolve(false),
  ]);
  return true;
}
