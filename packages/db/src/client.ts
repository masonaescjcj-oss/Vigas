import { sql } from 'drizzle-orm';
import { drizzle as drizzleProxy } from 'drizzle-orm/pg-proxy';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

export type Db = PostgresJsDatabase<typeof schema>;

export interface DbHandle {
  db: Db;
  close: () => Promise<void>;
  /** Drops every connection at once, rejecting queries that are still waiting. */
  destroy: () => Promise<void>;
}

export type DbProbeResult =
  | { ok: true }
  | { ok: false; code: string; message: string };

function connectionOptions(url: string, maxOverride?: number) {
  let parsed: URL | null = null;
  try {
    parsed = new URL(url);
  } catch {
    // Allow non-URL libpq strings.
  }
  const host = parsed?.hostname ?? '';
  const port = parsed?.port ?? '';
  const sslMode = parsed?.searchParams.get('sslmode');
  const isSupabase = host.endsWith('.supabase.co') || host.endsWith('.pooler.supabase.com');
  const isTxPooler = port === '6543' || parsed?.searchParams.get('pgbouncer') === 'true';

  return {
    max: maxOverride ?? (process.env.VERCEL ? 3 : 10),
    idle_timeout: 20,
    connect_timeout: 10,
    ...(isTxPooler ? { prepare: false } : {}),
    ...(isSupabase && sslMode !== 'disable' ? { ssl: 'require' as const } : {}),
    onnotice: () => {},
  };
}

export function createDb(url: string = process.env.DATABASE_URL ?? '', opts: { max?: number } = {}): DbHandle {
  if (!url) throw new Error('DATABASE_URL is not set');
  const client = postgres(url, connectionOptions(url, opts.max));
  return {
    db: drizzle(client, { schema }),
    close: () => client.end({ timeout: 5 }),
    destroy: () => client.end({ timeout: 0 }),
  };
}

let shared: DbHandle | undefined;

/**
 * `next build` with Cache Components hangs on database queries inside "use cache"
 * functions ("took too long during prerendering"): the postgres driver's sockets and
 * timers never settle there, even when the connection fails. During the build every
 * query therefore rejects at once, with no I/O, and pages prerender from their fallback
 * data; at runtime they revalidate from the real database within minutes.
 * Set VIGAS_DB_AT_BUILD=1 to query the real database during the build anyway.
 */
const NEXT_BUILD_WITHOUT_DB =
  process.env.NEXT_PHASE === 'phase-production-build' && process.env.VIGAS_DB_AT_BUILD !== '1';

function buildPhaseDb(): DbHandle {
  const db = drizzleProxy(
    async () => {
      throw new Error('Database is not used during next build');
    },
    { schema },
  ) as unknown as Db;
  return { db, close: async () => {}, destroy: async () => {} };
}

/** Process-wide connection pool built from DATABASE_URL. */
export function getDb(): Db {
  shared ??= NEXT_BUILD_WITHOUT_DB ? buildPhaseDb() : createDb();
  return shared.db;
}

/** How long a cached page may wait for one read before its connections are replaced. */
export const READ_DEADLINE_MS = 10_000;

export class DbDeadlineError extends Error {
  readonly code = 'DB_DEADLINE';
  constructor(ms: number) {
    super(`Database read did not finish within ${ms} ms`);
  }
}

/** Connection failures after which the same read can succeed on a new connection. */
const RETRYABLE = new Set(['DB_DEADLINE', 'CONNECTION_CLOSED', 'CONNECTION_DESTROYED', 'CONNECTION_ENDED', 'CONNECT_TIMEOUT', 'ECONNRESET', 'EPIPE', 'ETIMEDOUT']);

export function dbErrorCode(err: unknown): string {
  const e = err as { code?: string; cause?: { code?: string } } | null;
  return String(e?.cause?.code ?? e?.code ?? 'db_error');
}

function withDeadline<T>(work: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new DbDeadlineError(ms)), ms);
    work.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

let reads: DbHandle | undefined;

/**
 * Runs a read that is safe to repeat, with a deadline. A serverless instance that was suspended can
 * wake up holding dead sockets, on which a query never settles: pages then waited until the platform
 * killed them. After a timeout or a lost connection the pool is replaced and the read runs once more.
 * Reads have their own small pool, so replacing it never cuts off a billing write.
 */
export async function readWithDeadline<T>(
  read: (db: Db) => Promise<T>,
  opts: { ms?: number; url?: string } = {},
): Promise<T> {
  const ms = opts.ms ?? READ_DEADLINE_MS;
  const open = () => (reads ??= NEXT_BUILD_WITHOUT_DB ? buildPhaseDb() : createDb(opts.url, { max: process.env.VERCEL ? 2 : 5 }));
  const first = open();
  try {
    return await withDeadline(read(first.db), ms);
  } catch (err) {
    if (!RETRYABLE.has(dbErrorCode(err))) throw err;
    // Another read may have replaced the pool already.
    if (reads === first) {
      reads = undefined;
      void first.destroy().catch(() => {});
    }
    return withDeadline(read(open().db), ms);
  }
}

/** Closes the read pool (tests). */
export async function closeReadDb(): Promise<void> {
  const handle = reads;
  reads = undefined;
  await handle?.destroy();
}

/** Lightweight, non-throwing Postgres connectivity check. */
export async function probeDb(db: Db): Promise<DbProbeResult> {
  try {
    await db.execute(sql`SELECT 1`);
    return { ok: true };
  } catch (err) {
    const e = err as { code?: string; message?: string; cause?: { code?: string; message?: string } };
    const code = String(e.code || e.cause?.code || 'db_error');
    const message = String(e.cause?.message || e.message || 'Database connection failed.');
    return { ok: false, code, message };
  }
}
