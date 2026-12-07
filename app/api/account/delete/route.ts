import { NextRequest, NextResponse } from "next/server";
import { adminClient, getRequestUser } from "@/lib/supabase/user";

export const dynamic = "force-dynamic";

/**
 * Deletes the signed-in user's chef page and account. Required in-app by the
 * App Store, so it accepts the app's bearer token as well as the site cookie.
 */
export async function DELETE(request: NextRequest) {
  try {
    const user = await getRequestUser(request);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const admin = adminClient();

    // The chef row first; everything the chef owns cascades from it.
    const { error: chefErr } = await admin.from("chefs").delete().eq("id", user.id);
    if (chefErr) throw new Error(chefErr.message);

    const { error: deleteErr } = await admin.auth.admin.deleteUser(user.id);
    if (deleteErr) throw deleteErr;

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
