import { connect, createServer, type Server, type Socket } from 'node:net';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeReadDb, DbDeadlineError, readWithDeadline } from '../src/client';

const DATABASE = new URL(process.env.TEST_DATABASE_URL ?? 'postgres://vigas:vigas@localhost:5433/vigas_test');

/** A TCP proxy to Postgres that can silently stop forwarding, like a socket that died while idle. */
let proxy: Server;
let url: string;
const sockets: Socket[] = [];
const frozen = new WeakSet<Socket>();

beforeAll(async () => {
  proxy = createServer((client) => {
    const upstream = connect(Number(DATABASE.port || 5432), DATABASE.hostname);
    sockets.push(client, upstream);
    client.on('data', (chunk) => !frozen.has(client) && upstream.write(chunk));
    upstream.on('data', (chunk) => !frozen.has(client) && client.write(chunk));
    client.on('error', () => upstream.destroy());
    upstream.on('error', () => client.destroy());
    client.on('close', () => upstream.destroy());
  });
  await new Promise<void>((resolve) => proxy.listen(0, '127.0.0.1', resolve));
  const through = new URL(DATABASE);
  through.hostname = '127.0.0.1';
  through.port = String((proxy.address() as { port: number }).port);
  url = through.toString();
});

afterAll(async () => {
  await closeReadDb();
  for (const socket of sockets) socket.destroy();
  proxy.close();
});

// Generous enough that a slow first connection does not count as a dead one.
const one = () => readWithDeadline((db) => db.execute(sql`select 1 as n`), { url, ms: 2_000 });

describe('readWithDeadline', () => {
  it('replaces connections that stopped answering and repeats the read', async () => {
    expect((await one())[0]).toEqual({ n: 1 });
    for (const socket of sockets) frozen.add(socket);
    const started = Date.now();
    expect((await one())[0]).toEqual({ n: 1 });
    expect(Date.now() - started).toBeGreaterThanOrEqual(2_000);
  });

  it('gives up after the second attempt instead of hanging', async () => {
    await closeReadDb();
    const never = () => readWithDeadline(() => new Promise<never>(() => {}), { url, ms: 100 });
    await expect(never()).rejects.toBeInstanceOf(DbDeadlineError);
  });

  it('does not repeat a read that failed for another reason', async () => {
    let calls = 0;
    const broken = readWithDeadline(
      (db) => {
        calls += 1;
        return db.execute(sql`select * from no_such_table`);
      },
      { url, ms: 500 },
    );
    await expect(broken).rejects.toThrow();
    expect(calls).toBe(1);
  });
});
