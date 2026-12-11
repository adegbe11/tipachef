import { allow, clientIp } from "@/lib/rate-limit";
import { handleFree, handleProblem, normaliseHandle } from "../_lib/chef";
import { fail, json, route } from "../_lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Is a handle free? Used while a chef picks theirs.
export const GET = route(async (request: Request) => {
  if (!allow(`app-handle:${clientIp(request)}`, 60, 60 * 1000)) return fail("Too many requests. Please wait a minute.", 429);
  const slug = normaliseHandle(new URL(request.url).searchParams.get("slug") ?? "");
  if (handleProblem(slug)) return json({ available: false });
  return json({ available: await handleFree(slug) });
});
