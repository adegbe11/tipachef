import "server-only";

import { randomBytes } from "node:crypto";
import { many, one } from "@/lib/db";
import { isReservedSlug } from "@/lib/reserved";
import type { AuthUser } from "@/lib/auth/server";

// Chef rows for the app. chefs.id is the owner's user id.

/** Handles are lowercase, 2 to 50 characters, no hyphen at either end. Same as the app. */
export const HANDLE_RE = /^[a-z0-9](?:[a-z0-9-]{0,48}[a-z0-9])?$/;

export const normaliseHandle = (input: string) => input.trim().toLowerCase().replace(/[^a-z0-9-]/g, "");

/** Why a handle cannot be used, or null when its format is fine. */
export function handleProblem(slug: string) {
  if (!HANDLE_RE.test(slug)) return "That handle has characters we cannot use.";
  if (isReservedSlug(slug)) return `@${slug} is already taken.`;
  return null;
}

/** True when no chef other than `ownerId` holds the handle. */
export async function handleFree(slug: string, ownerId?: string) {
  const row = await one<{ id: string }>("select id from chefs where slug = $1", [slug]);
  return !row || row.id === ownerId;
}

/**
 * Who the public can see: not deleted, and not an account still waiting
 * for its email to be confirmed. Use with the chefs table aliased as c.
 */
export const LIVE = `(c.role is null or c.role <> 'deleted') and c.deleted_at is null
  and not exists (select 1 from users u where u.id = c.id and u.email_confirmed_at is null)`;

/** Columns anyone may read. The Stripe id stays on the server. */
export const PUBLIC_CHEF = `c.id, c.slug, c.name, c.role, c.bio, c.hook, c.image_url, c.cover_url, c.city, c.country,
  c.cuisines, c.currency, c.goal_label, c.goal_target, c.goal_current, c.tip_reward, c.instagram_url, c.tiktok_url,
  c.youtube_url, c.instagram_handle, c.website, c.available_for_hire, c.hire_event_types, c.hire_rate, c.hire_bio,
  c.weekly_pattern, c.usual_hours, c.michelin_stars, c.years_experience, c.awards, c.verified, c.is_independent,
  c.follower_count, c.published, c.signature_dishes, c.rating::float8 as rating, c.created_at,
  (c.stripe_account_id is not null) as has_payouts`;

/** The signed-in chef's own row. */
export const OWN_CHEF = `${PUBLIC_CHEF}, c.stripe_account_id, c.updated_at`;

/** True when the public may see this chef, or `viewerId` is that chef. */
export async function chefVisible(chefId: string, viewerId?: string | null) {
  if (viewerId && viewerId === chefId) return true;
  const row = await one(`select 1 from chefs c where c.id = $1 and ${LIVE}`, [chefId]);
  return Boolean(row);
}

const plainName = (value: unknown) =>
  typeof value === "string" ? value.replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 80) : "";

const citySlug = (value: unknown) =>
  typeof value === "string" ? value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) : "";

export type ChefSeed = { slug?: unknown; name?: unknown; city?: unknown };

/**
 * Makes sure the account has a chef row. Safe to call again. Returns the handle.
 * Tries the handle the person chose, then their email name, then chef-<id>.
 */
export async function ensureChef(user: AuthUser, seed: ChefSeed = {}) {
  const existing = await one<{ slug: string | null }>("select slug from chefs where id = $1", [user.id]);
  if (existing) return existing.slug;

  const name = plainName(seed.name) || plainName(user.full_name);
  const city = citySlug(seed.city) || null;
  const wanted = [
    typeof seed.slug === "string" ? normaliseHandle(seed.slug) : "",
    normaliseHandle(user.email.split("@")[0] ?? ""),
    `chef-${user.id.slice(0, 6).toLowerCase()}`,
    `chef-${randomBytes(4).toString("hex")}`,
  ];
  for (const slug of wanted) {
    if (!slug || handleProblem(slug)) continue;
    const rows = await many<{ slug: string }>(
      "insert into chefs (id, slug, name, city) values ($1, $2, $3, $4) on conflict do nothing returning slug",
      [user.id, slug, name, city],
    );
    if (rows[0]) return rows[0].slug;
    // Another request may have made the row in the meantime.
    const made = await one<{ slug: string | null }>("select slug from chefs where id = $1", [user.id]);
    if (made) return made.slug;
  }
  throw new Error("Could not create the chef row.");
}

/** What the app keeps about the signed-in person. */
export function appAccount(user: AuthUser, chefSlug: string | null) {
  return { id: user.id, email: user.email, apple: user.apple, google: user.google, chefSlug };
}
