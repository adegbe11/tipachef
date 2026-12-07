import { NextResponse } from "next/server";

/**
 * Lets iOS open tipachef.com/<handle> (a scanned QR code) in the app.
 * Needs APPLE_TEAM_ID from the Apple developer account. Payment and system
 * pages stay in the browser.
 */
export const dynamic = "force-dynamic";

export function GET() {
  const team = process.env.APPLE_TEAM_ID?.trim();
  if (!team) return new NextResponse("Not configured", { status: 404 });

  const appID = `${team}.com.tipachef.app`;
  const body = {
    applinks: {
      details: [
        {
          appIDs: [appID],
          components: [
            { "/": "/pay/*", exclude: true },
            { "/": "/app-return*", exclude: true },
            { "/": "/api/*", exclude: true },
            { "/": "/dashboard*", exclude: true },
            { "/": "/admin*", exclude: true },
            { "/": "/*" },
          ],
        },
      ],
    },
    webcredentials: { apps: [appID] },
  };
  return NextResponse.json(body, { headers: { "Cache-Control": "public, max-age=3600" } });
}
