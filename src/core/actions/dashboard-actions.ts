'use server';

import { count, desc, eq } from 'drizzle-orm';
import {
  getRequiredSessionUser,
  resolveWorkspaceScope,
  type ResolvedWorkspaceScope,
} from '@/core/auth/session';
import { workspaceIdOrAllSchema } from '@/core/auth/workspace-constants';
import { getDb, isDrizzleConfigured } from '@/core/db';
import { scopeByOwner } from '@/core/db/helpers';
import {
  activityLogs,
  tags,
  workspaces,
  type ActivityLogPayload,
} from '@/core/db/schema';
import {
  actionError,
  actionSuccess,
  type ActionResult,
} from '@/core/types/action-result';
import { createSupabaseAdminClient } from '@/core/utils/supabase/admin';
import { createSupabaseServerClient } from '@/core/utils/supabase/server';

const workspaceIdSchema = workspaceIdOrAllSchema;

export interface RecentActivityItem {
  id: string;
  entityType: string;
  action: string;
  payload: ActivityLogPayload;
  createdAt: string;
}

export interface DashboardSummary {
  workspaceCount: number;
  tagCount: number;
  recentActivities: RecentActivityItem[];
}

interface SupabaseActivityRow {
  id: string;
  entity_type: string;
  action: string;
  payload: ActivityLogPayload;
  created_at: string;
}

async function getSummaryViaSupabase(
  scope: ResolvedWorkspaceScope,
): Promise<DashboardSummary> {
  const supabase = scope.isCrossUserAccess
    ? createSupabaseAdminClient()
    : await createSupabaseServerClient();

  const wsQuery =
    scope.mode === 'all'
      ? supabase.from('workspaces').select('id', { count: 'exact', head: true })
      : supabase
          .from('workspaces')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', scope.userId);

  const tagsQuery =
    scope.mode === 'all'
      ? supabase.from('tags').select('id', { count: 'exact', head: true })
      : supabase
          .from('tags')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', scope.userId)
          .eq('workspace_id', scope.workspaceId);

  const logsQuery =
    scope.mode === 'all'
      ? supabase
          .from('activity_logs')
          .select('id, entity_type, action, payload, created_at')
          .order('created_at', { ascending: false })
          .limit(5)
      : supabase
          .from('activity_logs')
          .select('id, entity_type, action, payload, created_at')
          .eq('user_id', scope.userId)
          .eq('workspace_id', scope.workspaceId)
          .order('created_at', { ascending: false })
          .limit(5);

  const [wsRes, tagsRes, logsRes] = await Promise.all([
    wsQuery,
    tagsQuery,
    logsQuery,
  ]);

  const rows = (logsRes.data ?? []) as SupabaseActivityRow[];

  return {
    workspaceCount: wsRes.count ?? 0,
    tagCount: tagsRes.count ?? 0,
    recentActivities: rows.map((row) => ({
      id: row.id,
      entityType: row.entity_type,
      action: row.action,
      payload: row.payload ?? {},
      createdAt: row.created_at,
    })),
  };
}

export async function getDashboardSummaryAction(
  workspaceId: string,
): Promise<ActionResult<DashboardSummary>> {
  const parsed = workspaceIdSchema.safeParse(workspaceId);
  if (!parsed.success) {
    return actionError('Workspace ID không hợp lệ.');
  }

  try {
    const sessionUser = await getRequiredSessionUser();
    const scope = await resolveWorkspaceScope(sessionUser, parsed.data);

    if (!isDrizzleConfigured()) {
      const summary = await getSummaryViaSupabase(scope);
      return actionSuccess(summary);
    }

    try {
      const db = getDb();

      const [workspaceCountResult, tagCountResult, recentRows] =
        await Promise.all([
          scope.mode === 'all'
            ? db.select({ total: count() }).from(workspaces)
            : db
                .select({ total: count() })
                .from(workspaces)
                .where(eq(workspaces.userId, scope.userId)),
          scope.mode === 'all'
            ? db.select({ total: count() }).from(tags)
            : db
                .select({ total: count() })
                .from(tags)
                .where(scopeByOwner(tags, scope.userId, scope.workspaceId)),
          scope.mode === 'all'
            ? db
                .select({
                  id: activityLogs.id,
                  entityType: activityLogs.entityType,
                  action: activityLogs.action,
                  payload: activityLogs.payload,
                  createdAt: activityLogs.createdAt,
                })
                .from(activityLogs)
                .orderBy(desc(activityLogs.createdAt))
                .limit(5)
            : db
                .select({
                  id: activityLogs.id,
                  entityType: activityLogs.entityType,
                  action: activityLogs.action,
                  payload: activityLogs.payload,
                  createdAt: activityLogs.createdAt,
                })
                .from(activityLogs)
                .where(scopeByOwner(activityLogs, scope.userId, scope.workspaceId))
                .orderBy(desc(activityLogs.createdAt))
                .limit(5),
        ]);

      return actionSuccess({
        workspaceCount: workspaceCountResult[0]?.total ?? 0,
        tagCount: tagCountResult[0]?.total ?? 0,
        recentActivities: recentRows.map((row) => ({
          id: row.id,
          entityType: row.entityType,
          action: row.action,
          payload: row.payload,
          createdAt: row.createdAt.toISOString(),
        })),
      });
    } catch {
      const summary = await getSummaryViaSupabase(scope);
      return actionSuccess(summary);
    }
  } catch {
    return actionError('Không thể tải dữ liệu tổng quan của Workspace.');
  }
}
