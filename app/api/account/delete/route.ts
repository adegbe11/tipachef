import { NextRequest, NextResponse } from "next/server";
import { one, tx } from "@/lib/db";
import { SESSION_COOKIE, SIGNED_IN_COOKIE, getCurrentUser, writeAllowed } from "@/lib/auth/server";
import { DELETED_ROLE } from "@/lib/chef-live";
import { deleteChefPhotos } from "@/lib/media";
import { revokeAppleGrant } from "@/lib/apple-revoke";

export const dynamic = "force-dynamic";

/**
 * Deletes the signed-in user's account. Required in-app by the App Store, so
 * it accepts the app's bearer token as well as the site cookie.
 *
 * The profile is cleared and taken off the site, but the chef row stays:
 * tips and paid bookings are money records we must keep, and keeping the
 * row stops someone else claiming the handle on the chef's printed QR codes.
 * chefs has no foreign key to users, so removing the account leaves it.
 */
export async function DELETE(request: NextRequest) {
  try {
    if (!writeAllowed(request)) return NextResponse.json({ error: "Please open this page from Tip a Chef." }, { status: 403 });
    const user = await getCurrentUser(request);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const appleCode = typeof body?.appleAuthorizationCode === "string" ? body.appleAuthorizationCode : "";

    const chef = await one<{ id: string }>("select id from chefs where id = $1", [user.id]);

    if (chef) {
      await tx(async (q) => {
        await q(
          `update chefs set
             name = 'Deleted account', role = $2, bio = null, image_url = null, cover_url = null, hook = null,
             tip_reward = null, instagram_handle = null, instagram_url = null, tiktok_url = null, youtube_url = null,
             website = null, hire_bio = null, hire_rate = null, available_for_hire = false, stripe_account_id = null,
             signature_dishes = '[]'::jsonb, awards = '{}', published = false, deleted_at = now(), updated_at = now()
           where id = $1`,
          [user.id, DELETED_ROLE],
        );
        // Content the chef posted goes; money records stay.
        await q("delete from posts where chef_id = $1", [user.id]);
        await q("delete from extras where chef_id = $1", [user.id]);
        await q("delete from chef_photos where chef_id = $1", [user.id]);
        await q("delete from chef_availability where chef_id = $1", [user.id]);
      });
      await deleteChefPhotos(user.id).catch((err) => console.error("photo cleanup failed", err instanceof Error ? err.message : err));
    }

    await tx(async (q) => {
      await q("delete from device_tokens where user_id = $1", [user.id]);
      await q("delete from follows where follower_id = $1", [user.id]);
      // Every browser and app is signed out, then the account itself goes.
      await q("delete from sessions where user_id = $1", [user.id]);
      await q("delete from users where id = $1", [user.id]);
    });

    if (appleCode) await revokeAppleGrant(appleCode);

    const response = NextResponse.json({ success: true });
    response.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
    response.cookies.set(SIGNED_IN_COOKIE, "", { path: "/", maxAge: 0 });
    return response;
  } catch (err: unknown) {
    console.error("account/delete failed", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
