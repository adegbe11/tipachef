import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/server";
import { allow, clientIp, TOO_MANY } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/**
 * Reports a chef page, post, review, extra or message thread for moderation. Anyone can
 * report, signed in or not: the App Store requires a way to flag content,
 * and diners do not have accounts.
 */
const TYPES = new Set(["chef", "post", "review", "extra", "message"]);
const REASONS = new Set(["Spam", "Fake or impersonation", "Offensive", "Scam or fraud", "Something else"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  try {
    if (!allow(`report:${clientIp(request)}`, 10, 60 * 60 * 1000)) return NextResponse.json(TOO_MANY, { status: 429 });
    const { targetType, targetId, chefId, reason, details } = await request.json();
    if (!TYPES.has(targetType) || !UUID.test(String(targetId)) || !REASONS.has(reason) || (chefId && !UUID.test(String(chefId)))) {
      return NextResponse.json({ error: "Invalid report" }, { status: 400 });
    }

    const user = await getCurrentUser(request);
    // A chef id that no longer exists still files the report, without the link.
    await query(
      `insert into reports (target_type, target_id, chef_id, reason, details, reporter_id)
       values ($1, $2, (select id from chefs where id = $3), $4, $5, $6)`,
      [
        targetType,
        targetId,
        chefId || null,
        reason,
        typeof details === "string" ? details.trim().slice(0, 1000) || null : null,
        user?.id ?? null,
      ],
    );

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Report failed", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Could not send the report" }, { status: 500 });
  }
}
