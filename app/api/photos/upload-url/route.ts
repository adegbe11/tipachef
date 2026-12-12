import { getCurrentUser, writeAllowed } from "@/lib/auth/server";
import { getOwnChef } from "@/lib/chefs";
import { PHOTO_TYPES, photoKey, signedUpload } from "@/lib/media";
import { allow } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };
const fail = (error: string, status: number) => Response.json({ error }, { status, headers: noStore });
const KINDS = new Set(["avatar", "cover", "gallery", "post", "extra"]);

/**
 * A link to upload one photo to the chef's own folder. The browser or app PUTs
 * the file there with its Content-Type, then saves publicUrl through the
 * profile or post API, which only accepts the chef's own photos.
 */
export async function POST(request: Request) {
  if (!writeAllowed(request)) return fail("Please open this page from Tip a Chef.", 403);
  const user = await getCurrentUser(request);
  if (!user) return fail("Sign in again to continue.", 401);
  const body = (await request.json().catch(() => null)) as { kind?: unknown; contentType?: unknown } | null;
  const kind = typeof body?.kind === "string" ? body.kind : "";
  const contentType = typeof body?.contentType === "string" ? body.contentType.toLowerCase() : "";
  if (!KINDS.has(kind)) return fail("Please check your request.", 400);
  if (!PHOTO_TYPES.includes(contentType)) return fail("Use a JPG, PNG, WebP, GIF, HEIC or AVIF photo.", 400);
  if (!allow(`upload:${user.id}`, 60, 60 * 60 * 1000)) return fail("Too many uploads. Please wait a few minutes.", 429);
  try {
    const chef = await getOwnChef(user.id);
    if (!chef) return fail("Set up your chef page first.", 404);
    const key = photoKey(chef.id, kind, contentType);
    if (!key) return fail("Please check your request.", 400);
    return Response.json(signedUpload(key), { headers: noStore });
  } catch {
    return fail("Uploads aren't working right now. Please try again.", 503);
  }
}
