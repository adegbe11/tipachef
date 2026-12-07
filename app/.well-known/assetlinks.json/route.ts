import { NextResponse } from "next/server";

/**
 * Lets Android verify the app's tipachef.com links. Needs
 * ANDROID_SHA256_FINGERPRINTS: the app signing key's SHA-256, from
 * `eas credentials` or Play Console, comma separated if more than one.
 */
export const dynamic = "force-dynamic";

export function GET() {
  const prints = (process.env.ANDROID_SHA256_FINGERPRINTS ?? "")
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  if (prints.length === 0) return new NextResponse("Not configured", { status: 404 });

  return NextResponse.json(
    [
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: {
          namespace: "android_app",
          package_name: "com.tipachef.app",
          sha256_cert_fingerprints: prints,
        },
      },
    ],
    { headers: { "Cache-Control": "public, max-age=3600" } },
  );
}
