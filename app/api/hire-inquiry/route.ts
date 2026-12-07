import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { notifyChef } from "@/lib/push";
import { sendEmail, chefEmail, firstName } from "@/lib/email";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const { chef_id, name, email, event_type, event_date, guest_count, message } = await request.json();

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

    const supabase = await createServiceClient();

    const { error } = await supabase.from("hire_inquiries").insert({
      chef_id,
      name: cleanName,
      email: cleanEmail,
      event_type: typeof event_type === "string" ? event_type.trim().slice(0, 80) || null : null,
      event_date: event_date || null,
      guest_count: cleanGuestCount,
      message: cleanMessage || null,
      status: "new",
    });

    if (error) {
      console.error("Hire inquiry insert:", error.message);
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
    const { data: chef } = await supabase.from("chefs").select("name, slug").eq("id", chef_id).maybeSingle();
    const chefName = chef?.name ?? chef?.slug ?? "the chef";
    const details = [
      cleanEvent && `Event: ${cleanEvent}`,
      event_date && `Date: ${event_date}`,
      cleanGuestCount && `Guests: ${cleanGuestCount}`,
    ].filter(Boolean).join("\n");
    const to = await chefEmail(supabase, chef_id);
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
    const msg = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
