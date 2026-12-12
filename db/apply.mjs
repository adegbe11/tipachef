// Applies db/schema.sql to DATABASE_URL (safe to run again). Usage: node db/apply.mjs
import fs from "node:fs";
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL missing");
const client = new pg.Client({ connectionString: url });
await client.connect();
await client.query(fs.readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
const { rows } = await client.query("select table_name from information_schema.tables where table_schema='public' order by 1");
console.log("tables:", rows.map((r) => r.table_name).join(", "));
await client.end();
