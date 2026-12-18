import { and, eq, type SQL } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';

interface OwnedScopedTable {
  userId: PgColumn;
  workspaceId: PgColumn;
}

/**
 * Enforces strict multi-tenant data isolation by requiring both user_id
 * (from server session) and workspace_id on every business query.
 */
export function scopeByOwner(
  table: OwnedScopedTable,
  userId: string,
  workspaceId: string,
): SQL {
  const condition = and(
    eq(table.userId, userId),
    eq(table.workspaceId, workspaceId),
  );
  if (!condition) {
    throw new Error('Failed to build ownership scope condition.');
  }
  return condition;
}
