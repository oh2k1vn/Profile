'use client';

import {
  BarChart3,
  ExternalLink,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/core/components/states/empty-state';
import { ErrorState } from '@/core/components/states/error-state';
import { PageSkeleton } from '@/core/components/states/page-skeleton';
import { cn } from '@/core/lib/utils';
import { useAppStore } from '@/core/stores/use-app-store';
import {
  getCurrentPeriodKey,
  KPI_CATEGORY_META,
  KPI_DEFAULT_PAGE_SIZE,
  KPI_STATUS_META,
  PRT_SIZE_META,
} from '../constants';
import { useDeleteKpiItem, useKpiOverview } from '../hooks/use-kpi';
import {
  kpiCategoryValues,
  kpiStatusValues,
  prtSizeValues,
} from '../schemas/kpi-schema';
import type {
  KpiCategory,
  KpiItemDTO,
  KpiStatus,
  PrtSize,
} from '../types';
import { KpiItemFormDialog } from './kpi-item-form-dialog';
import { KpiPeriodPicker } from './kpi-period-picker';
import { KpiStatsGrid } from './kpi-stats-grid';
import { KpiTargetPanel } from './kpi-target-panel';

export function KpiView() {
  const activeWorkspaceId = useAppStore((state) => state.activeWorkspaceId);
  const [periodKey, setPeriodKey] = useState(getCurrentPeriodKey);
  const [category, setCategory] = useState<KpiCategory | 'all'>('all');
  const [status, setStatus] = useState<KpiStatus | 'all'>('all');
  const [prtSize, setPrtSize] = useState<PrtSize | 'all'>('all');
  const [page, setPage] = useState(1);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<KpiItemDTO | null>(null);

  const deleteMutation = useDeleteKpiItem();

  const { data, isLoading, isError, error, refetch } = useKpiOverview({
    workspaceId: activeWorkspaceId ?? '',
    periodKey,
    category,
    status,
    prtSize,
    page,
    limit: KPI_DEFAULT_PAGE_SIZE,
  });

  if (!activeWorkspaceId || isLoading) {
    return <PageSkeleton />;
  }

  if (isError) {
    return (
      <ErrorState
        title="Không thể tải dữ liệu KPI"
        message={error.message}
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }

  if (!data) {
    return <PageSkeleton />;
  }

  const totalPages = Math.max(1, Math.ceil(data.totalCount / data.limit));

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Quản lý KPI Công việc
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Theo dõi PRT (Small/Medium/Large), Support, Bug, Dự án Customer ngoài
            và đối chiếu chỉ tiêu kỳ vọng.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <KpiPeriodPicker
            value={periodKey}
            onChange={(nextPeriod) => {
              setPeriodKey(nextPeriod);
              setPage(1);
            }}
          />
          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setDialogOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            Thêm KPI
          </button>
        </div>
      </div>

      <KpiTargetPanel
        workspaceId={activeWorkspaceId}
        target={data.target}
        stats={data.stats}
      />

      <KpiStatsGrid stats={data.stats} />

      <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-foreground">
            Danh sách công việc ({data.totalCount})
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Lọc theo loại"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value as KpiCategory | 'all');
                setPage(1);
              }}
              className="rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-foreground"
            >
              <option value="all">Tất cả loại</option>
              {kpiCategoryValues.map((cat) => (
                <option key={cat} value={cat}>
                  {KPI_CATEGORY_META[cat].label}
                </option>
              ))}
            </select>

            <select
              aria-label="Lọc theo trạng thái"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as KpiStatus | 'all');
                setPage(1);
              }}
              className="rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-foreground"
            >
              <option value="all">Tất cả trạng thái</option>
              {kpiStatusValues.map((st) => (
                <option key={st} value={st}>
                  {KPI_STATUS_META[st].label}
                </option>
              ))}
            </select>

            <select
              aria-label="Lọc theo phân loại PRT"
              value={prtSize}
              onChange={(e) => {
                setPrtSize(e.target.value as PrtSize | 'all');
                setPage(1);
              }}
              className="rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-foreground"
            >
              <option value="all">Mọi size PRT</option>
              {prtSizeValues.map((sz) => (
                <option key={sz} value={sz}>
                  PRT {PRT_SIZE_META[sz].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {data.items.length === 0 ? (
          <EmptyState
            icon={BarChart3}
            title="Chưa có mục KPI nào phù hợp"
            description="Hãy thêm PRT, Support, Bug hoặc Dự án Customer ngoài cho kỳ hiện tại để bắt đầu thống kê."
            action={
              <button
                type="button"
                onClick={() => {
                  setEditingItem(null);
                  setDialogOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
              >
                <Plus className="h-4 w-4" />
                Thêm mục KPI đầu tiên
              </button>
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs uppercase text-muted-foreground">
                    <th className="py-2.5 pr-4 font-medium">Công việc</th>
                    <th className="py-2.5 pr-4 font-medium">Loại / Size</th>
                    <th className="py-2.5 pr-4 font-medium">Trạng thái</th>
                    <th className="py-2.5 pr-4 font-medium">Mốc ngày</th>
                    <th className="py-2.5 pr-4 font-medium">Liên kết PRT</th>
                    <th className="py-2.5 text-right font-medium">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.items.map((item) => {
                    const statusMeta = KPI_STATUS_META[item.status];
                    const catMeta = KPI_CATEGORY_META[item.category];
                    return (
                      <tr key={item.id} className="align-top">
                        <td className="py-3 pr-4">
                          <div className="font-medium text-foreground">
                            {item.title}
                          </div>
                          {item.metadata.customerName && (
                            <div className="text-xs text-muted-foreground">
                              KH: {item.metadata.customerName}
                            </div>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-md border border-border bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
                              {catMeta.shortLabel}
                            </span>
                            {item.category === 'prt' && item.prtSize && (
                              <span className="rounded-md border border-border bg-background px-2 py-0.5 text-xs font-medium text-foreground">
                                {PRT_SIZE_META[item.prtSize].label}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={cn(
                              'inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium',
                              statusMeta.badgeClass,
                            )}
                          >
                            {statusMeta.label}
                          </span>
                        </td>
                        <td className="py-3 pr-4 text-xs text-muted-foreground">
                          <div>Start: {item.startedAt ?? '—'}</div>
                          <div>Dev xong: {item.devCompletedAt ?? '—'}</div>
                          <div>Fix bug: {item.bugFixedAt ?? '—'}</div>
                        </td>
                        <td className="py-3 pr-4">
                          {item.category === 'prt' ? (
                            <div className="flex flex-wrap gap-1.5 text-xs">
                              {item.metadata.prdUrl && (
                                <a
                                  href={item.metadata.prdUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 rounded border border-border bg-background px-1.5 py-0.5 text-foreground hover:bg-accent"
                                >
                                  PRD <ExternalLink className="h-3 w-3" />
                                </a>
                              )}
                              {item.metadata.bugUrl && (
                                <a
                                  href={item.metadata.bugUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 rounded border border-border bg-background px-1.5 py-0.5 text-foreground hover:bg-accent"
                                >
                                  Bug <ExternalLink className="h-3 w-3" />
                                </a>
                              )}
                              {item.metadata.utaUrl && (
                                <a
                                  href={item.metadata.utaUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 rounded border border-border bg-background px-1.5 py-0.5 text-foreground hover:bg-accent"
                                >
                                  UTA <ExternalLink className="h-3 w-3" />
                                </a>
                              )}
                              {!item.metadata.prdUrl &&
                                !item.metadata.bugUrl &&
                                !item.metadata.utaUrl && (
                                  <span className="text-muted-foreground">—</span>
                                )}
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              —
                            </span>
                          )}
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              aria-label="Chỉnh sửa"
                              onClick={() => {
                                setEditingItem(item);
                                setDialogOpen(true);
                              }}
                              className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label="Xóa"
                              disabled={deleteMutation.isPending}
                              onClick={() => {
                                deleteMutation.mutate({
                                  id: item.id,
                                  workspaceId: activeWorkspaceId,
                                });
                              }}
                              className="rounded-md p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
                <span>
                  Trang {data.page} / {totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="rounded-md border border-border bg-background px-2.5 py-1 text-foreground disabled:opacity-50"
                  >
                    Trước
                  </button>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="rounded-md border border-border bg-background px-2.5 py-1 text-foreground disabled:opacity-50"
                  >
                    Sau
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {dialogOpen && (
        <KpiItemFormDialog
          workspaceId={activeWorkspaceId}
          defaultPeriodKey={periodKey}
          initialItem={editingItem}
          onClose={() => {
            setDialogOpen(false);
            setEditingItem(null);
          }}
        />
      )}
    </div>
  );
}
