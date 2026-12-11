// Copies every photo stored on Supabase Storage to R2 (media.tipachef.com)
// and points the database rows at the new address. Safe to run again: a
// photo already moved is skipped, and rows already pointing at R2 are left.
//
// Usage: DATABASE_URL=... MEDIA_SECRET=... node db/move-photos.mjs
import pg from "pg";

const MEDIA = "https://media.tipachef.com";
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();

// table, column, row id, owning chef id
const FIELDS = [
  ["chefs", "image_url", "id", "id"],
  ["chefs", "cover_url", "id", "id"],
  ["chef_photos", "url", "id", "chef_id"],
  ["posts", "image_url", "id", "chef_id"],
  ["extras", "image_url", "id", "chef_id"],
];

// https://<ref>.supabase.co/storage/v1/object/public/<bucket>/<path>
//   -> "<chef id>/<bucket>-<path with slashes as dashes>", so every photo sits
//      in its chef's folder like new uploads do.
function keyFor(url, chefId) {
  const m = /\/storage\/v1\/object\/public\/([^?#]+)/.exec(url);
  if (!m || !/^[0-9a-f-]{36}$/i.test(chefId)) return null;
  const flat = decodeURIComponent(m[1]).replace(/[^A-Za-z0-9_\-.]/g, "-").replace(/\.{2,}/g, ".");
  return `${chefId}/old-${flat}`;
}

let moved = 0, failed = 0;
for (const [table, column, id, owner] of FIELDS) {
  const { rows } = await db.query(`select ${id} as id, ${owner} as chef_id, ${column} as url from ${table} where ${column} like '%supabase.co/storage/%'`);
  for (const row of rows) {
    const key = keyFor(row.url, String(row.chef_id));
    if (!key) { failed++; continue; }
    try {
      const head = await fetch(`${MEDIA}/${key}`, { method: "HEAD" });
      if (!head.ok) {
        const res = await fetch(row.url.split("?")[0]);
        if (!res.ok) throw new Error(`download ${res.status}`);
        const type = (res.headers.get("content-type") || "image/jpeg").split(";")[0];
        const put = await fetch(`${MEDIA}/a/${key}`, {
          method: "PUT",
          headers: { Authorization: `Bearer ${process.env.MEDIA_SECRET}`, "Content-Type": type },
          body: Buffer.from(await res.arrayBuffer()),
        });
        if (!put.ok) throw new Error(`upload ${put.status} ${await put.text()}`);
      }
      await db.query(`update ${table} set ${column} = $1 where ${id} = $2`, [`${MEDIA}/${key}`, row.id]);
      moved++;
    } catch (err) {
      failed++;
      console.error(`${table}.${column} ${row.id}: ${err.message}`);
    }
  }
}
console.log({ moved, failed });
await db.end();
