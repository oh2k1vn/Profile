'use server';

import { and, desc, eq, type SQL } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  getRequiredSessionUser,
  resolveWorkspaceScope,
  type ResolvedWorkspaceScope,
} from '@/core/auth/session';
import { workspaceIdOrAllSchema } from '@/core/auth/workspace-constants';
import { getDb, isDrizzleConfigured } from '@/core/db';
import { scopeByOwner } from '@/core/db/helpers';
import { activityLogs } from '@/core/db/schema/core';
import {
  actionError,
  actionSuccess,
  type ActionResult,
} from '@/core/types/action-result';
import { createSupabaseAdminClient } from '@/core/utils/supabase/admin';
import { createSupabaseServerClient } from '@/core/utils/supabase/server';
import { KPI_DEFAULT_PAGE_SIZE } from '../constants';
import {
  kpiCategoryValues,
  kpiItemInputSchema,
  kpiItems,
  kpiMetadataSchema,
  kpiStatusValues,
  kpiTargetInputSchema,
  kpiTargets,
  prtSizeValues,
  type KpiItemInput,
  type KpiTargetInput,
} from '../schemas/kpi-schema';
import type {
  KpiCategory,
  KpiFilterParams,
  KpiItemDTO,
  KpiOverviewResult,
  KpiStatsSummary,
  KpiStatus,
  KpiTargetDTO,
  PrtGapSummary,
  PrtSize,
} from '../types';

const filterSchema = z.object({
  workspaceId: workspaceIdOrAllSchema,
  periodKey: z
    .string()
    .regex(/^\d{4}-Q[1-4]$/, 'Kỳ KPI phải có định dạng YYYY-Q1..Q4'),
  category: z.enum([...kpiCategoryValues, 'all']).optional().default('all'),
  status: z.enum([...kpiStatusValues, 'all']).optional().default('all'),
  prtSize: z.enum([...prtSizeValues, 'all']).optional().default('all'),
  page: z.number().int().min(1).optional().default(1),
  limit: z.number().int().min(1).max(50).optional().default(KPI_DEFAULT_PAGE_SIZE),
});

const deleteSchema = z.object({
  id: z.string().uuid(),
  workspaceId: workspaceIdOrAllSchema,
});

interface SupabaseKpiItemRow {
  id: string;
  workspace_id: string;
  title: string;
  category: string;
  prt_size: string | null;
  status: string;
  period_key: string;
  started_at: string | null;
  dev_completed_at: string | null;
  bug_fixed_at: string | null;
  metadata: unknown;
  created_at: string;
  updated_at: string;
}

interface SupabaseKpiTargetRow {
  period_key: string;
  target_small: number;
  target_medium: number;
  target_large: number;
}

function normalizeCategory(value: string): KpiCategory {
  return (kpiCategoryValues as readonly string[]).includes(value)
    ? (value as KpiCategory)
    : 'prt';
}

function normalizePrtSize(value: string | null): PrtSize | null {
  if (!value) {
    return null;
  }
  return (prtSizeValues as readonly string[]).includes(value)
    ? (value as PrtSize)
    : null;
}

function normalizeStatus(value: string): KpiStatus {
  return (kpiStatusValues as readonly string[]).includes(value)
    ? (value as KpiStatus)
    : 'todo';
}

function mapSupabaseKpiItem(row: SupabaseKpiItemRow): KpiItemDTO {
  const parsedMeta = kpiMetadataSchema.safeParse(row.metadata ?? {});
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    title: row.title,
    category: normalizeCategory(row.category),
    prtSize: normalizePrtSize(row.prt_size),
    status: normalizeStatus(row.status),
    periodKey: row.period_key,
    startedAt: row.started_at,
    devCompletedAt: row.dev_completed_at,
    bugFixedAt: row.bug_fixed_at,
    metadata: parsedMeta.success
      ? parsedMeta.data
      : { prdUrl: '', bugUrl: '', utaUrl: '', customerName: '', notes: '' },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function diffDays(startStr: string | null, endStr: string | null): number | null {
  if (!startStr || !endStr) {
    return null;
  }
  const startMs = Date.parse(startStr);
  const endMs = Date.parse(endStr);
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs < startMs) {
    return null;
  }
  return Math.round(((endMs - startMs) / (1000 * 60 * 60 * 24)) * 10) / 10;
}

function computeKpiStats(
  periodItems: KpiItemDTO[],
  target: KpiTargetDTO,
): KpiStatsSummary {
  const byCategory: Record<KpiCategory, number> = {
    prt: 0,
    support: 0,
    bug: 0,
    external_customer: 0,
  };
  const byStatus: Record<KpiStatus, number> = {
    todo: 0,
    in_dev: 0,
    dev_done: 0,
    fixing_bug: 0,
    done: 0,
  };

  const devDurations: number[] = [];
  const bugFixDurations: number[] = [];
  let pendingDevCount = 0;
  let pendingBugFixCount = 0;

  const prtAchieved: Record<PrtSize, number> = { small: 0, medium: 0, large: 0 };
  const prtInProgress: Record<PrtSize, number> = { small: 0, medium: 0, large: 0 };

  for (const item of periodItems) {
    byCategory[item.category] += 1;
    byStatus[item.status] += 1;

    if (item.status === 'todo' || item.status === 'in_dev') {
      pendingDevCount += 1;
    }
    if (item.status === 'fixing_bug') {
      pendingBugFixCount += 1;
    }

    const devDays = diffDays(item.startedAt, item.devCompletedAt);
    if (devDays !== null) {
      devDurations.push(devDays);
    }

    const fixDays = diffDays(item.devCompletedAt, item.bugFixedAt);
    if (fixDays !== null) {
      bugFixDurations.push(fixDays);
    }

    if (item.category === 'prt' && item.prtSize) {
      if (item.status === 'dev_done' || item.status === 'done') {
        prtAchieved[item.prtSize] += 1;
      } else {
        prtInProgress[item.prtSize] += 1;
      }
    }
  }

  const targetMap: Record<PrtSize, number> = {
    small: target.targetSmall,
    medium: target.targetMedium,
    large: target.targetLarge,
  };

  const prtGaps: PrtGapSummary[] = prtSizeValues.map((size) => {
    const expected = targetMap[size];
    const achieved = prtAchieved[size];
    return {
      size,
      target: expected,
      actualAchieved: achieved,
      inProgressCount: prtInProgress[size],
      missingCount: Math.max(0, expected - achieved),
    };
  });

  const avgDevDays =
    devDurations.length > 0
      ? Math.round(
          (devDurations.reduce((sum, d) => sum + d, 0) / devDurations.length) *
            10,
        ) / 10
      : null;

  const avgBugFixDays =
    bugFixDurations.length > 0
      ? Math.round(
          (bugFixDurations.reduce((sum, d) => sum + d, 0) /
            bugFixDurations.length) *
            10,
        ) / 10
      : null;

  return {
    totalItems: periodItems.length,
    byCategory,
    byStatus,
    avgDevDays,
    avgBugFixDays,
    pendingDevCount,
    pendingBugFixCount,
    prtGaps,
    totalMissingPrt: prtGaps.reduce((sum, g) => sum + g.missingCount, 0),
  };
}

function applyClientFilters(
  items: KpiItemDTO[],
  category: KpiCategory | 'all',
  status: KpiStatus | 'all',
  prtSize: PrtSize | 'all',
): KpiItemDTO[] {
  return items.filter((item) => {
    if (category !== 'all' && item.category !== category) {
      return false;
    }
    if (status !== 'all' && item.status !== status) {
      return false;
    }
    if (prtSize !== 'all' && item.prtSize !== prtSize) {
      return false;
    }
    return true;
  });
}

async function getOverviewViaSupabase(
  scope: ResolvedWorkspaceScope,
  params: z.infer<typeof filterSchema>,
): Promise<KpiOverviewResult> {
  const supabase = scope.isCrossUserAccess
    ? createSupabaseAdminClient()
    : await createSupabaseServerClient();

  const baseItemsQuery = supabase
    .from('kpi_items')
    .select(
      'id, workspace_id, title, category, prt_size, status, period_key, started_at, dev_completed_at, bug_fixed_at, metadata, created_at, updated_at',
    )
    .eq('period_key', params.periodKey)
    .order('created_at', { ascending: false });

  const baseTargetQuery = supabase
    .from('kpi_targets')
    .select('period_key, target_small, target_medium, target_large')
    .eq('period_key', params.periodKey);

  const [itemsRes, targetRes] = await Promise.all([
    scope.mode === 'all'
      ? baseItemsQuery
      : baseItemsQuery
          .eq('user_id', scope.userId)
          .eq('workspace_id', scope.workspaceId),
    scope.mode === 'all'
      ? baseTargetQuery
          .eq('user_id', scope.userId)
          .eq('workspace_id', scope.workspaceId)
          .maybeSingle()
      : baseTargetQuery
          .eq('user_id', scope.userId)
          .eq('workspace_id', scope.workspaceId)
          .maybeSingle(),
  ]);

  const allPeriodItems = ((itemsRes.data ?? []) as SupabaseKpiItemRow[]).map(
    mapSupabaseKpiItem,
  );
  const targetRow = targetRes.data as SupabaseKpiTargetRow | null;
  const target: KpiTargetDTO = {
    periodKey: params.periodKey,
    targetSmall: targetRow?.target_small ?? 0,
    targetMedium: targetRow?.target_medium ?? 0,
    targetLarge: targetRow?.target_large ?? 0,
  };

  const stats = computeKpiStats(allPeriodItems, target);
  const filtered = applyClientFilters(
    allPeriodItems,
    params.category,
    params.status,
    params.prtSize,
  );
  const offset = (params.page - 1) * params.limit;

  return {
    items: filtered.slice(offset, offset + params.limit),
    totalCount: filtered.length,
    page: params.page,
    limit: params.limit,
    target,
    stats,
  };
}

export async function getKpiOverviewAction(
  input: KpiFilterParams,
): Promise<ActionResult<KpiOverviewResult>> {
  const parsed = filterSchema.safeParse(input);
  if (!parsed.success) {
    return actionError('Tham số lọc KPI không hợp lệ.');
  }

  try {
    const sessionUser = await getRequiredSessionUser();
    const params = parsed.data;
    const scope = await resolveWorkspaceScope(sessionUser, params.workspaceId);

    if (!isDrizzleConfigured()) {
      return actionSuccess(await getOverviewViaSupabase(scope, params));
    }

    try {
      const db = getDb();
      const baseScope =
        scope.mode === 'all'
          ? eq(kpiItems.periodKey, params.periodKey)
          : (and(
              scopeByOwner(kpiItems, scope.userId, scope.workspaceId),
              eq(kpiItems.periodKey, params.periodKey),
            ) as SQL);

      const [rawItems, targetRows] = await Promise.all([
        db
          .select({
            id: kpiItems.id,
            workspaceId: kpiItems.workspaceId,
            title: kpiItems.title,
            category: kpiItems.category,
            prtSize: kpiItems.prtSize,
            status: kpiItems.status,
            periodKey: kpiItems.periodKey,
            startedAt: kpiItems.startedAt,
            devCompletedAt: kpiItems.devCompletedAt,
            bugFixedAt: kpiItems.bugFixedAt,
            metadata: kpiItems.metadata,
            createdAt: kpiItems.createdAt,
            updatedAt: kpiItems.updatedAt,
          })
          .from(kpiItems)
          .where(baseScope)
          .orderBy(desc(kpiItems.createdAt)),
        db
          .select({
            periodKey: kpiTargets.periodKey,
            targetSmall: kpiTargets.targetSmall,
            targetMedium: kpiTargets.targetMedium,
            targetLarge: kpiTargets.targetLarge,
          })
          .from(kpiTargets)
          .where(
            and(
              scopeByOwner(kpiTargets, scope.userId, scope.workspaceId),
              eq(kpiTargets.periodKey, params.periodKey),
            ),
          )
          .limit(1),
      ]);

      const allPeriodItems: KpiItemDTO[] = rawItems.map((row) => ({
        id: row.id,
        workspaceId: row.workspaceId,
        title: row.title,
        category: normalizeCategory(row.category),
        prtSize: normalizePrtSize(row.prtSize),
        status: normalizeStatus(row.status),
        periodKey: row.periodKey,
        startedAt: row.startedAt,
        devCompletedAt: row.devCompletedAt,
        bugFixedAt: row.bugFixedAt,
        metadata: row.metadata,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      }));

      const targetRow = targetRows[0];
      const target: KpiTargetDTO = {
        periodKey: params.periodKey,
        targetSmall: targetRow?.targetSmall ?? 0,
        targetMedium: targetRow?.targetMedium ?? 0,
        targetLarge: targetRow?.targetLarge ?? 0,
      };

      const stats = computeKpiStats(allPeriodItems, target);
      const filtered = applyClientFilters(
        allPeriodItems,
        params.category,
        params.status,
        params.prtSize,
      );
      const offset = (params.page - 1) * params.limit;

      return actionSuccess({
        items: filtered.slice(offset, offset + params.limit),
        totalCount: filtered.length,
        page: params.page,
        limit: params.limit,
        target,
        stats,
      });
    } catch {
      return actionSuccess(await getOverviewViaSupabase(scope, params));
    }
  } catch {
    return actionError('Không thể tải dữ liệu KPI.');
  }
}

async function logKpiActivity(
  userId: string,
  workspaceId: string,
  entityId: string,
  action: string,
  title: string,
  useAdminClient = false,
): Promise<void> {
  if (isDrizzleConfigured()) {
    try {
      const db = getDb();
      await db.insert(activityLogs).values({
        userId,
        workspaceId,
        entityType: 'kpi_item',
        entityId,
        action,
        payload: { title, summary: `KPI · ${action}` },
      });
      return;
    } catch {
      // Fallback below
    }
  }
  const supabase = useAdminClient
    ? createSupabaseAdminClient()
    : await createSupabaseServerClient();
  await supabase.from('activity_logs').insert({
    user_id: userId,
    workspace_id: workspaceId,
    entity_type: 'kpi_item',
    entity_id: entityId,
    action,
    payload: { title, summary: `KPI · ${action}` },
  });
}

export async function upsertKpiItemAction(
  input: KpiItemInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = kpiItemInputSchema.safeParse(input);
  if (!parsed.success) {
    return actionError(
      'Dữ liệu KPI không hợp lệ.',
      parsed.error.flatten().fieldErrors,
    );
  }

  try {
    const sessionUser = await getRequiredSessionUser();
    const data = parsed.data;
    const scope = await resolveWorkspaceScope(sessionUser, data.workspaceId);
    const prtSize = data.category === 'prt' ? (data.prtSize ?? null) : null;
    const metadata = kpiMetadataSchema.parse({
      prdUrl: data.category === 'prt' ? data.prdUrl : '',
      bugUrl: data.category === 'prt' ? data.bugUrl : '',
      utaUrl: data.category === 'prt' ? data.utaUrl : '',
      customerName: data.category === 'external_customer' ? data.customerName : '',
      notes: data.notes,
    });

    const startedAt = data.startedAt || null;
    const devCompletedAt = data.devCompletedAt || null;
    const bugFixedAt = data.bugFixedAt || null;

    let savedId: string | undefined;

    if (isDrizzleConfigured()) {
      try {
        const db = getDb();
        if (data.id) {
          const [updated] = await db
            .update(kpiItems)
            .set({
              title: data.title,
              category: data.category,
              prtSize,
              status: data.status,
              periodKey: data.periodKey,
              startedAt,
              devCompletedAt,
              bugFixedAt,
              metadata,
              updatedAt: new Date(),
            })
            .where(
              scope.mode === 'all'
                ? eq(kpiItems.id, data.id)
                : and(
                    eq(kpiItems.id, data.id),
                    scopeByOwner(kpiItems, scope.userId, scope.workspaceId),
                  ),
            )
            .returning({ id: kpiItems.id });
          savedId = updated?.id;
        } else {
          const [inserted] = await db
            .insert(kpiItems)
            .values({
              userId: scope.userId,
              workspaceId: scope.workspaceId,
              title: data.title,
              category: data.category,
              prtSize,
              status: data.status,
              periodKey: data.periodKey,
              startedAt,
              devCompletedAt,
              bugFixedAt,
              metadata,
            })
            .returning({ id: kpiItems.id });
          savedId = inserted?.id;
        }
      } catch {
        savedId = undefined;
      }
    }

    if (!savedId) {
      const supabase = scope.isCrossUserAccess
        ? createSupabaseAdminClient()
        : await createSupabaseServerClient();
      const payload = {
        user_id: scope.userId,
        workspace_id: scope.workspaceId,
        title: data.title,
        category: data.category,
        prt_size: prtSize,
        status: data.status,
        period_key: data.periodKey,
        started_at: startedAt,
        dev_completed_at: devCompletedAt,
        bug_fixed_at: bugFixedAt,
        metadata,
        updated_at: new Date().toISOString(),
      };

      if (data.id) {
        const updateQuery = supabase
          .from('kpi_items')
          .update(
            scope.mode === 'all'
              ? {
                  title: data.title,
                  category: data.category,
                  prt_size: prtSize,
                  status: data.status,
                  period_key: data.periodKey,
                  started_at: startedAt,
                  dev_completed_at: devCompletedAt,
                  bug_fixed_at: bugFixedAt,
                  metadata,
                  updated_at: new Date().toISOString(),
                }
              : payload,
          )
          .eq('id', data.id);
        const { data: updated } = await (
          scope.mode === 'all'
            ? updateQuery
            : updateQuery
                .eq('user_id', scope.userId)
                .eq('workspace_id', scope.workspaceId)
        )
          .select('id')
          .single();
        savedId = updated?.id as string | undefined;
      } else {
        const { data: inserted } = await supabase
          .from('kpi_items')
          .insert(payload)
          .select('id')
          .single();
        savedId = inserted?.id as string | undefined;
      }
    }

    if (!savedId) {
      return actionError('Không thể lưu mục KPI.');
    }

    await logKpiActivity(
      scope.userId,
      scope.workspaceId,
      savedId,
      data.id ? 'updated' : 'created',
      data.title,
      scope.isCrossUserAccess,
    );

    revalidatePath('/kpi');
    revalidatePath('/');
    return actionSuccess({ id: savedId });
  } catch {
    return actionError('Đã xảy ra lỗi khi lưu KPI.');
  }
}

export async function deleteKpiItemAction(input: {
  id: string;
  workspaceId: string;
}): Promise<ActionResult<{ id: string }>> {
  const parsed = deleteSchema.safeParse(input);
  if (!parsed.success) {
    return actionError('Dữ liệu xóa không hợp lệ.');
  }

  try {
    const sessionUser = await getRequiredSessionUser();
    const scope = await resolveWorkspaceScope(sessionUser, parsed.data.workspaceId);
    let deleted = false;

    if (isDrizzleConfigured()) {
      try {
        const db = getDb();
        const [row] = await db
          .delete(kpiItems)
          .where(
            scope.mode === 'all'
              ? eq(kpiItems.id, parsed.data.id)
              : and(
                  eq(kpiItems.id, parsed.data.id),
                  scopeByOwner(kpiItems, scope.userId, scope.workspaceId),
                ),
          )
          .returning({ id: kpiItems.id });
        deleted = Boolean(row?.id);
      } catch {
        deleted = false;
      }
    }

    if (!deleted) {
      const supabase = scope.isCrossUserAccess
        ? createSupabaseAdminClient()
        : await createSupabaseServerClient();
      const delQuery = supabase
        .from('kpi_items')
        .delete()
        .eq('id', parsed.data.id);
      const { error } = await (
        scope.mode === 'all'
          ? delQuery
          : delQuery
              .eq('user_id', scope.userId)
              .eq('workspace_id', scope.workspaceId)
      );
      deleted = !error;
    }

    if (!deleted) {
      return actionError('Không thể xóa mục KPI.');
    }

    revalidatePath('/kpi');
    revalidatePath('/');
    return actionSuccess({ id: parsed.data.id });
  } catch {
    return actionError('Đã xảy ra lỗi khi xóa KPI.');
  }
}

export async function upsertKpiTargetAction(
  input: KpiTargetInput,
): Promise<ActionResult<KpiTargetDTO>> {
  const parsed = kpiTargetInputSchema.safeParse(input);
  if (!parsed.success) {
    return actionError(
      'Chỉ tiêu KPI kỳ vọng không hợp lệ.',
      parsed.error.flatten().fieldErrors,
    );
  }

  try {
    const sessionUser = await getRequiredSessionUser();
    const data = parsed.data;
    const scope = await resolveWorkspaceScope(sessionUser, data.workspaceId);
    let saved = false;

    if (isDrizzleConfigured()) {
      try {
        const db = getDb();
        await db
          .insert(kpiTargets)
          .values({
            userId: scope.userId,
            workspaceId: scope.workspaceId,
            periodKey: data.periodKey,
            targetSmall: data.targetSmall,
            targetMedium: data.targetMedium,
            targetLarge: data.targetLarge,
          })
          .onConflictDoUpdate({
            target: [kpiTargets.workspaceId, kpiTargets.periodKey],
            set: {
              targetSmall: data.targetSmall,
              targetMedium: data.targetMedium,
              targetLarge: data.targetLarge,
              updatedAt: new Date(),
            },
          });
        saved = true;
      } catch {
        saved = false;
      }
    }

    if (!saved) {
      const supabase = scope.isCrossUserAccess
        ? createSupabaseAdminClient()
        : await createSupabaseServerClient();
      const { error } = await supabase.from('kpi_targets').upsert(
        {
          user_id: scope.userId,
          workspace_id: scope.workspaceId,
          period_key: data.periodKey,
          target_small: data.targetSmall,
          target_medium: data.targetMedium,
          target_large: data.targetLarge,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'workspace_id,period_key' },
      );
      saved = !error;
    }

    if (!saved) {
      return actionError('Không thể lưu KPI kỳ vọng.');
    }

    revalidatePath('/kpi');
    return actionSuccess({
      periodKey: data.periodKey,
      targetSmall: data.targetSmall,
      targetMedium: data.targetMedium,
      targetLarge: data.targetLarge,
    });
  } catch {
    return actionError('Đã xảy ra lỗi khi lưu KPI kỳ vọng.');
  }
}
