import { NextRequest, NextResponse } from "next/server";
import { one, query } from "@/lib/db";
import { notifyChef } from "@/lib/push";
import { sendEmail, chefEmail, firstName } from "@/lib/email";
import { allow, clientIp, TOO_MANY } from "@/lib/rate-limit";
import { isDeletedChef } from "@/lib/chef-live";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const ip = clientIp(request);
    if (!allow(`inquiry:${ip}`, 5, 60 * 60 * 1000)) return NextResponse.json(TOO_MANY, { status: 429 });

    const { chef_id, name, email, event_type, event_date, guest_count, message, website } = await request.json().catch(() => ({}));
    // Hidden field real people leave empty.
    if (typeof website === "string" && website.trim()) return NextResponse.json({ success: true });

    const cleanName = typeof name === "string" ? name.trim().slice(0, 100) : "";
    const cleanEmail = typeof email === "string" ? email.trim().toLowerCase().slice(0, 254) : "";
    const cleanMessage = typeof message === "string" ? message.trim().slice(0, 2_000) : "";
    const cleanGuestCount = guest_count == null ? null : Number(guest_count);

    if (
      !/^[0-9a-f-]{36}$/i.test(String(chef_id ?? "")) ||
      !cleanName ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) ||
      (cleanGuestCount !== null && (!Number.isInteger(cleanGuestCount) || cleanGuestCount < 1 || cleanGuestCount > 1_000))
    ) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    if (event_date && !/^\d{4}-\d{2}-\d{2}$/.test(String(event_date))) {
      return NextResponse.json({ error: "Invalid date" }, { status: 400 });
    }
    if (!allow(`inquiry-to:${cleanEmail}`, 3, 24 * 60 * 60 * 1000) || !allow(`inquiry-chef:${chef_id}:${ip}`, 2, 24 * 60 * 60 * 1000)) {
      return NextResponse.json(TOO_MANY, { status: 429 });
    }

    const target = await one<{ id: string; role: string | null }>("select id, role from chefs where id = $1", [chef_id]);
    if (!target || isDeletedChef(target)) return NextResponse.json({ error: "Chef not found" }, { status: 404 });

    // A diner this chef blocked: accept quietly so they can't tell, send nothing.
    const blocked = await one("select email from chef_blocks where chef_id = $1 and email = $2", [chef_id, cleanEmail]);
    if (blocked) return NextResponse.json({ success: true });

    try {
      await query(
        `insert into hire_inquiries (chef_id, name, email, event_type, event_date, guest_count, message, status)
         values ($1, $2, $3, $4, $5, $6, $7, 'new')`,
        [
          chef_id,
          cleanName,
          cleanEmail,
          typeof event_type === "string" ? event_type.trim().slice(0, 80) || null : null,
          event_date || null,
          cleanGuestCount === null ? null : String(cleanGuestCount),
          cleanMessage || null,
        ],
      );
    } catch (error) {
      console.error("Hire inquiry insert:", error instanceof Error ? error.message : error);
      return NextResponse.json({ error: "Failed to save inquiry" }, { status: 500 });
    }

    const cleanEvent = typeof event_type === "string" ? event_type.trim().slice(0, 80) : "";
    await notifyChef(
      chef_id,
      "bookings",
      "New booking request",
      [cleanName, cleanEvent, event_date].filter(Boolean).join(" · "),
      { kind: "booking" },
    );

    // Email both sides. The chef's reply goes straight to the diner.
    const chef = await one<{ name: string | null; slug: string | null }>("select name, slug from chefs where id = $1", [chef_id]);
    const chefName = chef?.name ?? chef?.slug ?? "the chef";
    const details = [
      cleanEvent && `Event: ${cleanEvent}`,
      event_date && `Date: ${event_date}`,
      cleanGuestCount && `Guests: ${cleanGuestCount}`,
    ].filter(Boolean).join("\n");
    const to = await chefEmail(chef_id);
    await Promise.all([
      to
        ? sendEmail({
            to,
            replyTo: cleanEmail,
            subject: `New booking request from ${cleanName}`,
            text: [
              `${cleanName} wants to book you.`,
              details,
              cleanMessage ? `"${cleanMessage}"` : "",
              `Open the Tip a Chef app to send a price, or reply to this email to write to ${firstName(cleanName)}.`,
            ].filter(Boolean).join("\n\n"),
          })
        : Promise.resolve(false),
      sendEmail({
        to: cleanEmail,
        replyTo: to,
        subject: `Your request to ${chefName}`,
        text: [
          `Hi ${firstName(cleanName)},`,
          `Your booking request was sent to ${chefName}.`,
          details,
          `They will reply by email, usually with a price and a link to pay.`,
        ].filter(Boolean).join("\n\n"),
      }),
    ]);

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("hire-inquiry failed", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
