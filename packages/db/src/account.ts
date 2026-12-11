import { and, desc, eq, inArray, like, sql } from 'drizzle-orm';
import { randomBase62, randomId, sha256Hex } from '@vigas/core/server';
import type { Db } from './client';
import { accounts, apiKeys, contentReports, oauthCodes, sessions, users } from './schema';
import { normalizeEmail } from './auth';

/** Domain of the placeholder email a deleted account keeps (never deliverable). */
const DELETED_DOMAIN = 'deleted.vigas.app';

const emailTag = (email: string) => sha256Hex(`vigas-deleted:${normalizeEmail(email)}`).slice(0, 32);

/**
 * Deletes a user's account at their request (Play and App Store require in-app deletion).
 * Personal data goes: email, name, password, sessions, API keys and pending sign-in codes. The
 * billing rows stay, unlinked from any person, because payments must be kept for accounting.
 * A one-way hash of the email is kept in the placeholder address so the same email signing up
 * again gets no second welcome credit (see `wasEmailDeleted`). Remaining credit is forfeited.
 */
export async function deleteUserAccount(db: Db, userId: string): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [user] = await tx.select({ id: users.id, email: users.email }).from(users).where(eq(users.id, userId)).limit(1);
    if (!user) return false;
    if (user.email.endsWith(`@${DELETED_DOMAIN}`)) return true;
    const accountRows = await tx.select({ id: accounts.id }).from(accounts).where(eq(accounts.userId, userId));
    const accountIds = accountRows.map((a) => a.id);
    await tx.delete(sessions).where(eq(sessions.userId, userId));
    await tx.delete(oauthCodes).where(eq(oauthCodes.userId, userId));
    if (accountIds.length > 0) await tx.delete(apiKeys).where(inArray(apiKeys.accountId, accountIds));
    await tx
      .update(users)
      .set({
        email: `deleted-${emailTag(user.email)}-${randomBase62(8).toLowerCase()}@${DELETED_DOMAIN}`,
        name: null,
        passwordHash: `deleted:${randomBase62(48)}`,
        role: 'user',
      })
      .where(eq(users.id, userId));
    return true;
  });
}

/** True when an account with this email was deleted before (used to withhold a repeat welcome credit). */
export async function wasEmailDeleted(db: Db, email: string): Promise<boolean> {
  const rows = await db
    .select({ id: users.id })
    .from(users)
    .where(like(users.email, `deleted-${emailTag(email)}-%@${DELETED_DOMAIN}`))
    .limit(1);
  return rows.length > 0;
}

export const REPORT_REASONS = ['harmful', 'hateful', 'sexual', 'incorrect', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export async function createContentReport(
  db: Db,
  input: { userId: string | null; modelId: string | null; reason: ReportReason; comment?: string | null; prompt?: string | null; answer: string },
): Promise<string> {
  const id = randomId('rep');
  await db.insert(contentReports).values({
    id,
    userId: input.userId,
    modelId: input.modelId?.slice(0, 200) ?? null,
    reason: input.reason,
    comment: input.comment?.trim().slice(0, 1000) || null,
    prompt: input.prompt?.slice(0, 4000) ?? null,
    answer: input.answer.slice(0, 8000),
  });
  return id;
}

export async function listContentReports(db: Db, opts: { status?: 'open' | 'reviewed' | 'dismissed'; limit?: number } = {}) {
  return db
    .select({
      id: contentReports.id,
      modelId: contentReports.modelId,
      reason: contentReports.reason,
      comment: contentReports.comment,
      prompt: contentReports.prompt,
      answer: contentReports.answer,
      status: contentReports.status,
      createdAt: contentReports.createdAt,
      email: users.email,
    })
    .from(contentReports)
    .leftJoin(users, eq(users.id, contentReports.userId))
    .where(opts.status ? eq(contentReports.status, opts.status) : sql`true`)
    .orderBy(desc(contentReports.createdAt))
    .limit(Math.min(opts.limit ?? 100, 500));
}

export async function setContentReportStatus(db: Db, id: string, status: 'open' | 'reviewed' | 'dismissed'): Promise<boolean> {
  const rows = await db.update(contentReports).set({ status }).where(and(eq(contentReports.id, id))).returning({ id: contentReports.id });
  return rows.length > 0;
}
