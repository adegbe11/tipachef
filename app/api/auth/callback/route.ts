import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// Old sign-in links pointed here. Accounts no longer go through this address,
// so anyone arriving with one is sent to sign in.
export function GET(request: NextRequest) {
  return NextResponse.redirect(new URL("/login", request.nextUrl.origin), 303);
}
