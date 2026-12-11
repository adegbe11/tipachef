import "server-only";

import { Pool, type QueryResultRow } from "pg";

// Tip a Chef's database: Postgres on Railway (replaced Supabase on 2026-12-11).
// One small pool per server instance.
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

export async function query<T extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []) {
  return pool().query<T>(text, params);
}

export async function one<T extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []): Promise<T | null> {
  return (await query<T>(text, params)).rows[0] ?? null;
}

export async function many<T extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []): Promise<T[]> {
  return (await query<T>(text, params)).rows;
}

/** Runs `fn` in one transaction. */
export async function tx<T>(fn: (q: (text: string, params?: unknown[]) => Promise<{ rows: QueryResultRow[] }>) => Promise<T>): Promise<T> {
  const client = await pool().connect();
  try {
    await client.query("begin");
    const result = await fn((text, params = []) => client.query(text, params));
    await client.query("commit");
    return result;
  } catch (err) {
    await client.query("rollback").catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}
