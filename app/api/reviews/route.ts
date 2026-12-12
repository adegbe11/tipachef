import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { one } from "@/lib/db";
import { recordTip } from "@/lib/payments";

export const dynamic = "force-dynamic";

/**
 * A review from someone who just paid.
 *
 * Diners have no accounts, so the proof is the Stripe Checkout session id the
 * payer is sent back with. Only a paid session counts, and each payment can
 * be reviewed once, so every published review traces to real money.
 */
export async function POST(request: NextRequest) {
  try {
    const { sessionId, rating, body, name } = await request.json();

    const r = Number(rating);
    const text = typeof body === "string" ? body.trim().slice(0, 1500) : "";
    const author = typeof name === "string" && name.trim() ? name.trim().slice(0, 80) : "Anonymous";

    if (typeof sessionId !== "string" || !/^cs_(test|live)_[A-Za-z0-9]{10,200}$/.test(sessionId) || !Number.isInteger(r) || r < 1 || r > 5) {
      return NextResponse.json({ error: "Invalid review" }, { status: 400 });
    }

    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.payment_status !== "paid" || !session.metadata?.chef_id) {
      return NextResponse.json({ error: "Payment not found" }, { status: 400 });
    }

    const md = session.metadata;
    let source: { source_tip_id?: string; source_inquiry_id?: string };

    if (md.kind === "booking") {
      if (!md.inquiry_id) return NextResponse.json({ error: "Payment not found" }, { status: 400 });
      source = { source_inquiry_id: md.inquiry_id };
    } else {
      // The webhook may not have landed yet; recording here is idempotent.
      const tip = await recordTip(session);
      if (!tip) return NextResponse.json({ error: "Payment not found" }, { status: 400 });
      source = { source_tip_id: tip.id };
    }

    const tipId = source.source_tip_id ?? null;
    const inquiryId = source.source_inquiry_id ?? null;
    if (inquiryId && !/^[0-9a-f-]{36}$/i.test(inquiryId)) return NextResponse.json({ error: "Payment not found" }, { status: 400 });
    const already = tipId
      ? await one("select id from reviews where source_tip_id = $1", [tipId])
      : await one("select id from reviews where source_inquiry_id = $1", [inquiryId]);
    if (already) return NextResponse.json({ error: "Already reviewed" }, { status: 409 });

    try {
      await one(
        `insert into reviews (chef_id, author_name, rating, body, is_published, source_tip_id, source_inquiry_id)
         values ($1, $2, $3, $4, true, $5, $6)`,
        [md.chef_id, author, r, text || null, tipId, inquiryId],
      );
    } catch (error) {
      if ((error as { code?: string }).code === "23505") return NextResponse.json({ error: "Already reviewed" }, { status: 409 });
      throw error;
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("reviews failed", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
