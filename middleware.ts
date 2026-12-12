import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Only a quick look for the sign-in cookies, no database (this runs at the edge).
// Every page and API behind it checks the session for real on the server.
export function middleware(request: NextRequest) {
  const signedIn = request.cookies.has("tac_session") || request.cookies.has("tac_signed_in");
  if (!signedIn) return NextResponse.redirect(new URL("/login", request.url));
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/dashboard", "/admin/:path*", "/admin"],
};
