import "server-only";

import { randomBytes } from "node:crypto";
import { one } from "@/lib/db";
import { isReservedSlug } from "@/lib/reserved";
import { DELETED_ROLE, LIVE_CHEF_SQL } from "@/lib/chef-live";
import { deletePhoto, isOwnPhoto } from "@/lib/media";
import type { AuthUser } from "@/lib/auth/server";

// A chef's own profile row. chefs.id is the owner's user id. There is no row
// level security on this database, so every rule about who may change what
// lives here and in the API routes that call it.

export type ChefRow = Record<string, unknown> & { id: string; slug: string | null; name: string; role: string | null };

/** 2 to 50 characters: lowercase letters, digits and inner hyphens. */
const SLUG = /^[a-z0-9][a-z0-9-]{0,48}[a-z0-9]$/;

export const cleanSlug = (value: unknown) => (typeof value === "string" ? value.trim().toLowerCase().replace(/[^a-z0-9-]/g, "") : "");

/** Why a handle can't be used, or null when it can (format and reserved words only). */
export function slugProblem(slug: string): string | null {
  if (!SLUG.test(slug)) return "Use 2 to 50 letters, numbers or hyphens.";
  if (isReservedSlug(slug)) return "That name is taken. Try another.";
  return null;
}

export async function slugAvailable(slug: string) {
  if (slugProblem(slug)) return false;
  return !(await one("select 1 from chefs where slug = $1", [slug]));
}

/** The signed-in chef's own row (deleted accounts excluded). */
export async function getOwnChef(userId: string) {
  return (await one(`select * from chefs where id = $1 and ${LIVE_CHEF_SQL}`, [userId])) as ChefRow | null;
}

const plainName = (value: string | null | undefined) => (value ?? "").replace(/[<>]/g, "").trim().slice(0, 80);

/**
 * The chef row for this account, made on first use with id = user id.
 * Uses the handle the person picked at sign-up when it is free, else one made
 * from their email.
 */
export async function ensureChef(user: AuthUser, wanted?: unknown): Promise<ChefRow | null> {
  const existing = (await one("select * from chefs where id = $1", [user.id])) as ChefRow | null;
  if (existing) return existing.role === DELETED_ROLE ? null : existing;

  const local = user.email.split("@")[0] ?? "";
  const name = plainName(user.full_name) || plainName(local) || "Chef";
  const bases = [cleanSlug(wanted), cleanSlug(local).replace(/^-+|-+$/g, "").slice(0, 44)].filter((s) => s && !slugProblem(s));
  const base = bases[0] ?? "chef";
  const candidates = [...bases];
  for (let i = 2; i <= 9; i++) candidates.push(`${base.slice(0, 44)}-${i}`);
  for (let i = 0; i < 5; i++) candidates.push(`${base.slice(0, 44)}-${randomBytes(3).toString("hex")}`);

  for (const slug of candidates) {
    if (slugProblem(slug)) continue;
    const row = (await one(
      "insert into chefs (id, slug, name) values ($1, $2, $3) on conflict do nothing returning *",
      [user.id, slug, name],
    )) as ChefRow | null;
    if (row) return row;
    // Made by a parallel request, or the handle is taken: check which.
    const mine = (await one("select * from chefs where id = $1", [user.id])) as ChefRow | null;
    if (mine) return mine.role === DELETED_ROLE ? null : mine;
  }
  return null;
}

// Profile edits -------------------------------------------------------------------

type Rule = (value: unknown, chefId: string) => { value: unknown } | { error: string };

const text = (max: number, label: string, required = false): Rule => (value) => {
  if (value === null || value === undefined || value === "") return required ? { error: `${label} can't be empty.` } : { value: null };
  if (typeof value !== "string") return { error: `Check your ${label.toLowerCase()}.` };
  const trimmed = value.trim();
  if (!trimmed) return required ? { error: `${label} can't be empty.` } : { value: null };
  if (trimmed.length > max) return { error: `${label} is too long. Keep it under ${max} characters.` };
  return { value: trimmed };
};

// Chefs type a link or just their handle, so both are kept as typed. Only web
// links are allowed as links: "javascript:" and the like are refused.
const link = (label: string): Rule => (value) => {
  if (value === null || value === undefined || (typeof value === "string" && !value.trim())) return { value: null };
  if (typeof value !== "string" || value.trim().length > 300 || /[<>]/.test(value)) return { error: `Check the ${label} link.` };
  const raw = value.trim();
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw) && !/^https?:\/\//i.test(raw)) return { error: `Check the ${label} link.` };
  return { value: raw };
};

const photo = (label: string): Rule => (value, chefId) => {
  if (value === null || value === undefined || value === "") return { value: null };
  return isOwnPhoto(value, chefId) ? { value } : { error: `Upload the ${label} again.` };
};

const RULES: Record<string, Rule> = {
  name: (value) => {
    const r = text(80, "Name", true)(value, "");
    if ("value" in r && typeof r.value === "string" && /[<>]/.test(r.value)) return { error: "Names can't contain < or >." };
    return r;
  },
  role: (value) => {
    const r = text(60, "Role")(value, "");
    if ("value" in r && typeof r.value === "string" && r.value.toLowerCase() === DELETED_ROLE) return { error: "Choose another role." };
    return r;
  },
  bio: text(300, "Restaurant"),
  hook: text(1000, "Your story"),
  tip_reward: text(4000, "Thank-you reward"),
  goal_label: text(100, "Goal"),
  goal_target: (value) => {
    if (value === null || value === undefined || value === "") return { value: 0 };
    const n = Number(value);
    return Number.isInteger(n) && n >= 0 && n <= 10_000_000 ? { value: n } : { error: "Use a whole number for the goal." };
  },
  instagram_url: link("Instagram"),
  tiktok_url: link("TikTok"),
  youtube_url: link("YouTube"),
  website: link("website"),
  available_for_hire: (value) => (typeof value === "boolean" ? { value } : { error: "Check the hire setting." }),
  hire_event_types: text(300, "Event types"),
  hire_rate: text(100, "Rate"),
  hire_bio: text(2000, "Hire description"),
  cuisines: text(200, "Cuisines"),
  city: (value) => {
    if (value === null || value === undefined) return { value: null };
    if (typeof value !== "string") return { error: "Check the city." };
    const slug = value.trim().toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "").replace(/-+/g, "-").replace(/^-|-$/g, "");
    if (slug.length > 80) return { error: "Check the city." };
    return { value: slug || null };
  },
  image_url: photo("profile photo"),
  cover_url: photo("cover photo"),
};

/** Fields a chef may change. Counters, the handle, Stripe and verification stay server-managed. */
export const EDITABLE_FIELDS = Object.keys(RULES);

/** Checks a profile edit. Unknown fields are refused rather than ignored. */
export function checkChefPatch(body: unknown, chefId: string): { patch: Record<string, unknown> } | { error: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { error: "Please check your details." };
  const patch: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(body as Record<string, unknown>)) {
    const rule = RULES[key];
    if (!rule) return { error: "That can't be changed here." };
    const result = rule(value, chefId);
    if ("error" in result) return result;
    patch[key] = result.value;
  }
  if (!Object.keys(patch).length) return { error: "Nothing to save." };
  return { patch };
}

/** Saves a checked edit to the chef's own row and removes photos it replaced. */
export async function updateOwnChef(chefId: string, patch: Record<string, unknown>) {
  const before = await getOwnChef(chefId);
  if (!before) return null;
  const keys = Object.keys(patch).filter((k) => RULES[k]);
  const sets = keys.map((k, i) => `${k} = $${i + 2}`);
  const row = (await one(
    `update chefs set ${sets.join(", ")}, updated_at = now() where id = $1 and ${LIVE_CHEF_SQL} returning *`,
    [chefId, ...keys.map((k) => patch[k])],
  )) as ChefRow | null;
  if (row) {
    for (const col of ["image_url", "cover_url"]) {
      const old = before[col];
      if (col in patch && old !== row[col] && isOwnPhoto(old, chefId)) await deletePhoto(old);
    }
  }
  return row;
}

/** Deletes a chef's photo that is no longer used (a removed post, for example). */
export async function dropPhoto(url: unknown, chefId: string) {
  if (isOwnPhoto(url, chefId)) await deletePhoto(url);
}
