import { createClient as createJsClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { createClient } from "./server";

/**
 * The signed-in user for an API request.
 *
 * The website sends a session cookie; the mobile app sends a bearer token.
 * Both are accepted, so an endpoint works from either without a second copy.
 */
export async function getRequestUser(request: Request): Promise<User | null> {
  const header = request.headers.get("authorization") ?? "";
  const token = /^bearer\s+/i.test(header) ? header.replace(/^bearer\s+/i, "").trim() : "";

  if (token) {
    const client = createJsClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    const { data } = await client.auth.getUser(token);
    return data.user ?? null;
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}

/** Service-role client with no cookie handling, for webhooks and server work. */
export function adminClient(): SupabaseClient {
  return createJsClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
