'use server';

import { count, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { getRequiredSessionUser } from '@/core/auth/session';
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
import { createSupabaseServerClient } from '@/core/utils/supabase/server';

const workspaceIdSchema = z.string().uuid('Workspace ID không hợp lệ');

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
  userId: string,
  workspaceId: string,
): Promise<DashboardSummary> {
  const supabase = await createSupabaseServerClient();

  const [wsRes, tagsRes, logsRes] = await Promise.all([
    supabase
      .from('workspaces')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId),
    supabase
      .from('tags')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('workspace_id', workspaceId),
    supabase
      .from('activity_logs')
      .select('id, entity_type, action, payload, created_at')
      .eq('user_id', userId)
      .eq('workspace_id', workspaceId)
      .order('created_at', { ascending: false })
      .limit(5),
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
    const user = await getRequiredSessionUser();

    if (!isDrizzleConfigured()) {
      const summary = await getSummaryViaSupabase(user.id, parsed.data);
      return actionSuccess(summary);
    }

    try {
      const db = getDb();

      const [workspaceCountResult, tagCountResult, recentRows] =
        await Promise.all([
          db
            .select({ total: count() })
            .from(workspaces)
            .where(eq(workspaces.userId, user.id)),
          db
            .select({ total: count() })
            .from(tags)
            .where(scopeByOwner(tags, user.id, parsed.data)),
          db
            .select({
              id: activityLogs.id,
              entityType: activityLogs.entityType,
              action: activityLogs.action,
              payload: activityLogs.payload,
              createdAt: activityLogs.createdAt,
            })
            .from(activityLogs)
            .where(scopeByOwner(activityLogs, user.id, parsed.data))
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
      const summary = await getSummaryViaSupabase(user.id, parsed.data);
      return actionSuccess(summary);
    }
  } catch {
    return actionError('Không thể tải dữ liệu tổng quan của Workspace.');
  }
}
