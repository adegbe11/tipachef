import { NextRequest, NextResponse } from "next/server";
import { adminClient, getRequestUser } from "@/lib/supabase/user";
import { DELETED_ROLE } from "@/lib/chef-live";
import { revokeAppleGrant } from "@/lib/apple-revoke";

export const dynamic = "force-dynamic";

/**
 * Deletes the signed-in user's account. Required in-app by the App Store, so
 * it accepts the app's bearer token as well as the site cookie.
 *
 * The profile is cleared and taken off the site, but the chef row stays:
 * tips and paid bookings are money records we must keep, and keeping the
 * row stops someone else claiming the handle on the chef's printed QR codes.
 */
const CLEARED: Record<string, unknown> = {
  name: "Deleted account",
  role: DELETED_ROLE,
  bio: null,
  image_url: null,
  cover_url: null,
  hook: null,
  tip_reward: null,
  instagram_handle: null,
  instagram_url: null,
  tiktok_url: null,
  youtube_url: null,
  website: null,
  hire_bio: null,
  hire_rate: null,
  available_for_hire: false,
  stripe_account_id: null,
  signature_dishes: [],
  awards: [],
};

async function emptyFolder(bucket: string, folder: string) {
  const db = adminClient();
  const { data } = await db.storage.from(bucket).list(folder);
  if (data?.length) await db.storage.from(bucket).remove(data.map((f) => `${folder}/${f.name}`));
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await getRequestUser(request);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const appleCode = typeof body?.appleAuthorizationCode === "string" ? body.appleAuthorizationCode : "";

    const admin = adminClient();

    const { data: chef } = await admin.from("chefs").select("id").eq("id", user.id).maybeSingle();
    if (chef) {
      const { error } = await admin.from("chefs").update(CLEARED).eq("id", user.id);
      if (error) throw new Error(error.message);
      // Only on a database that has the column; ignored otherwise.
      await admin.from("chefs").update({ deleted_at: new Date().toISOString() }).eq("id", user.id);

      // Content the chef posted goes; money records stay.
      await Promise.all([
        admin.from("posts").delete().eq("chef_id", user.id),
        admin.from("extras").delete().eq("chef_id", user.id),
        admin.from("chef_photos").delete().eq("chef_id", user.id),
        admin.from("chef_availability").delete().eq("chef_id", user.id),
        admin.from("device_tokens").delete().eq("user_id", user.id),
      ]);
      await Promise.all(["avatars", "covers", "gallery"].map((b) => emptyFolder(b, user.id).catch(() => undefined)));
    }

    if (appleCode) await revokeAppleGrant(appleCode);

    const { error: deleteErr } = await admin.auth.admin.deleteUser(user.id);
    if (deleteErr) throw deleteErr;

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    console.error("account/delete failed", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
