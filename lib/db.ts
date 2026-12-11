import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { Client, Pool, type QueryResultRow } from "pg";

// Tip a Chef's database: Postgres on Railway (replaced Supabase on 2026-12-11).
// On Cloudflare each query opens a connection through Hyperdrive, which keeps the
// real connections to Railway warm (a Worker can't share one pool between visits).
// Locally and during the build it uses one small pool on DATABASE_URL.

type Runner = { query: (text: string, params?: unknown[]) => Promise<{ rows: QueryResultRow[] }> };

const g = globalThis as unknown as { __tacPool?: Pool };

function pool() {
  if (!g.__tacPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL is not configured.");
    g.__tacPool = new Pool({ connectionString, max: 4, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 8_000 });
    g.__tacPool.on("error", () => undefined);
  }
  return g.__tacPool;
}

function cloudflare() {
  try {
    const { env, ctx } = getCloudflareContext();
    const hd = (env as { HYPERDRIVE?: { connectionString: string } }).HYPERDRIVE;
    return hd ? { connectionString: hd.connectionString, ctx } : null;
  } catch {
    return null; // next dev, next build
  }
}

async function withClient<T>(fn: (c: Runner) => Promise<T>): Promise<T> {
  const cf = cloudflare();
  if (cf) {
    const client = new Client({ connectionString: cf.connectionString });
    client.on("error", () => undefined);
    await client.connect();
    try {
      return await fn(client as unknown as Runner);
    } finally {
      cf.ctx.waitUntil(client.end().catch(() => undefined));
    }
  }
  const client = await pool().connect();
  try {
    return await fn(client as unknown as Runner);
  } finally {
    client.release();
  }
}

export async function query<T extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []) {
  if (!cloudflare()) return pool().query<T>(text, params);
  return withClient((c) => c.query(text, params)) as Promise<{ rows: T[]; rowCount?: number | null }>;
}

export async function one<T extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []): Promise<T | null> {
  return ((await query<T>(text, params)).rows[0] as T | undefined) ?? null;
}

export async function many<T extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []): Promise<T[]> {
  return (await query<T>(text, params)).rows as T[];
}

/** Runs `fn` in one transaction. */
export async function tx<T>(fn: (q: (text: string, params?: unknown[]) => Promise<{ rows: QueryResultRow[] }>) => Promise<T>): Promise<T> {
  return withClient(async (client) => {
    await client.query("begin");
    try {
      const result = await fn((text, params = []) => client.query(text, params));
      await client.query("commit");
      return result;
    } catch (err) {
      await client.query("rollback").catch(() => undefined);
      throw err;
    }
  });
}
