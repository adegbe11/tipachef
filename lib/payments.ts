import type Stripe from "stripe";
import type { SupabaseClient } from "@supabase/supabase-js";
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

export async function recordTip(
  db: SupabaseClient,
  session: Stripe.Checkout.Session,
): Promise<RecordedTip | null> {
  const md = session.metadata ?? {};
  const paymentId = paymentIntentId(session);
  if (!md.chef_id || !paymentId || session.payment_status !== "paid") return null;

  const existing = await db.from("tips").select("id").eq("stripe_payment_id", paymentId).maybeSingle();
  if (existing.data) return { id: existing.data.id, chefId: md.chef_id };

  // The tip itself, without the diner's service fee. Older sessions have no
  // tip_cents and no fee, so the total is the tip.
  const amount = Number(md.tip_cents) > 0 ? Number(md.tip_cents) : (session.amount_total ?? 0);
  const tipper = md.tipper_name || "Anonymous";
  const { data, error } = await db
    .from("tips")
    .insert({
      chef_id: md.chef_id,
      amount_cents: amount,
      message: md.message || null,
      tipper_name: tipper,
      stripe_payment_id: paymentId,
    })
    .select("id")
    .single();

  if (error) {
    // Lost the race to the other caller: the row is there now.
    if (error.code === "23505") {
      const again = await db.from("tips").select("id").eq("stripe_payment_id", paymentId).maybeSingle();
      return again.data ? { id: again.data.id, chefId: md.chef_id } : null;
    }
    throw new Error(error.message);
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
export async function recordBookingPayment(
  db: SupabaseClient,
  session: Stripe.Checkout.Session,
): Promise<boolean> {
  const md = session.metadata ?? {};
  const paymentId = paymentIntentId(session);
  if (!md.inquiry_id || !paymentId || session.payment_status !== "paid") return false;

  const { data, error } = await db
    .from("hire_inquiries")
    .update({
      paid_cents: session.amount_total ?? 0,
      paid_at: new Date().toISOString(),
      stripe_payment_id: paymentId,
      status: "booked",
    })
    .eq("id", md.inquiry_id)
    .is("paid_at", null)
    .select("id, chef_id, name, email, event_type, event_date")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return false;

  // Block the day so the public calendar stops offering it.
  if (data.event_date) {
    await db
      .from("chef_availability")
      .upsert({ chef_id: data.chef_id, day: data.event_date, reason: "booked" }, { onConflict: "chef_id,day" })
      .then(({ error: e }) => e && console.error("Availability block failed", e.message));
  }

  await notifyChef(
    data.chef_id,
    "bookings",
    "Booking paid",
    `${data.name} paid ${formatMinor(session.amount_total ?? 0, session.currency ?? "eur")}`,
    { kind: "booking", inquiry_id: data.id },
  );

  const paid = formatMinor(session.amount_total ?? 0, session.currency ?? "eur");
  const { data: chef } = await db.from("chefs").select("name, slug").eq("id", data.chef_id).maybeSingle();
  const chefName = chef?.name ?? chef?.slug ?? "your chef";
  const what = `${data.event_type || "booking"}${data.event_date ? ` on ${data.event_date}` : ""}`;
  const to = await chefEmail(db, data.chef_id);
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
