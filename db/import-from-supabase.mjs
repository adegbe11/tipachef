// Copies Tip a Chef's accounts and tables from Supabase into DATABASE_URL.
// Safe to run again: every row is upserted by its key, so a second run picks
// up anything written on Supabase since the first (the final sync).
//
// Accounts with passwords need supabase/export-users.sql run once in the
// Supabase SQL editor. Without it, accounts are still copied but have no
// password, and those members sign in with an email link instead.
//
// Usage (from the tipachef folder):
//   DATABASE_URL=... NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node db/import-from-supabase.mjs
import pg from "pg";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();

async function readAll(table) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from(table).select("*").range(from, from + 999);
    if (error) throw new Error(`${table}: ${error.message}`);
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

async function columnsOf(table) {
  const { rows } = await db.query(
    "select column_name, data_type from information_schema.columns where table_schema = 'public' and table_name = $1",
    [table],
  );
  return new Map(rows.map((r) => [r.column_name, r.data_type]));
}

async function upsert(table, rows, keys) {
  if (!rows.length) return 0;
  const cols = await columnsOf(table);
  const names = Object.keys(rows[0]).filter((c) => cols.has(c));
  const updates = names.filter((c) => !keys.includes(c));
  let written = 0;
  for (const row of rows) {
    const values = names.map((c) => {
      const v = row[c];
      if (v !== null && typeof v === "object" && cols.get(c) === "jsonb") return JSON.stringify(v);
      return v;
    });
    const sql = `insert into ${table} (${names.join(", ")}) values (${names.map((_, i) => `$${i + 1}`).join(", ")})
      on conflict (${keys.join(", ")}) do ${updates.length ? `update set ${updates.map((c) => `${c} = excluded.${c}`).join(", ")}` : "nothing"}`;
    await db.query(sql, values);
    written++;
  }
  return written;
}

const report = {};
// Copied tips must not bump goal_current again: the copied chef row already counts them.
await db.query("alter table tips disable trigger tips_bump_goal");

// ── Accounts ─────────────────────────────────────────────
const exported = await supabase.rpc("tipachef_export_users");
let accounts = [];
if (exported.error) {
  console.warn("No password export (run supabase/export-users.sql first):", exported.error.message);
  for (let page = 1; ; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    accounts.push(...data.users.map((u) => ({
      id: u.id, email: u.email, password_hash: null, email_confirmed_at: u.email_confirmed_at,
      created_at: u.created_at, updated_at: u.updated_at, last_sign_in_at: u.last_sign_in_at,
      meta: u.user_metadata, deleted_at: null,
      google_sub: u.identities?.find((i) => i.provider === "google")?.id ?? null,
      apple_sub: u.identities?.find((i) => i.provider === "apple")?.id ?? null,
    })));
    if (data.users.length < 1000) break;
  }
  report.passwords = "not copied";
} else {
  accounts = exported.data;
  report.passwords = "copied";
}
const seen = new Set();
const userRows = [];
for (const u of accounts) {
  const email = (u.email || "").trim().toLowerCase();
  if (u.deleted_at || !email || seen.has(email)) continue;
  seen.add(email);
  const meta = u.meta || {};
  userRows.push({
    id: u.id,
    email,
    password_hash: u.password_hash || null,
    email_confirmed_at: u.email_confirmed_at,
    google_sub: u.google_sub || null,
    apple_sub: u.apple_sub || null,
    full_name: meta.full_name || meta.name || null,
    created_at: u.created_at,
    updated_at: u.updated_at || u.created_at,
    last_sign_in_at: u.last_sign_in_at,
  });
}
report.users = await upsert("users", userRows, ["id"]);

// ── Tables, parents before children ──────────────────────
const TABLES = [
  ["restaurants", ["id"]],
  ["profiles", ["id"]],
  ["chefs", ["id"]],
  ["tips", ["id"]],
  ["hire_inquiries", ["id"]],
  ["messages", ["id"]],
  ["reviews", ["id"]],
  ["follows", ["follower_id", "chef_id"]],
  ["posts", ["id"]],
  ["extras", ["id"]],
  ["chef_photos", ["id"]],
  ["chef_availability", ["chef_id", "day"]],
  ["device_tokens", ["id"]],
  ["notifications", ["id"]],
  ["reports", ["id"]],
  ["chef_blocks", ["chef_id", "email"]],
];
for (const [table, keys] of TABLES) {
  try {
    report[table] = await upsert(table, await readAll(table), keys);
  } catch (err) {
    // A table that was never created on Supabase (reports, chef_blocks before
    // their migrations) has nothing to copy.
    if (/schema cache|does not exist|Could not find/.test(String(err.message))) report[table] = "not on Supabase";
    else throw err;
  }
}

await db.query("alter table tips enable trigger tips_bump_goal");
console.log(JSON.stringify(report, null, 1));
await db.end();
