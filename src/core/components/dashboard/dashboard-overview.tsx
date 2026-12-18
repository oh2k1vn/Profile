'use client';

import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  ArrowRight,
  Briefcase,
  LogOut,
  ShieldCheck,
  Tag,
  UserCheck,
} from 'lucide-react';
import Link from 'next/link';
import {
  getDashboardSummaryAction,
  type DashboardSummary,
} from '@/core/actions/dashboard-actions';
import { signOutAction } from '@/core/auth/actions';
import type { SessionUser } from '@/core/auth/session';
import { ALL_WORKSPACES_ID } from '@/core/auth/workspace-constants';
import { EmptyState } from '@/core/components/states/empty-state';
import { ErrorState } from '@/core/components/states/error-state';
import type { WorkspaceRow } from '@/core/db/schema';
import { ModuleIcon } from '@/core/registry/icon-resolver';
import { getEnabledModules } from '@/core/registry/module-registry';
import { useAppStore } from '@/core/stores/use-app-store';

interface DashboardOverviewProps {
  user: SessionUser;
  workspaces: WorkspaceRow[];
}

export function DashboardOverview({
  user,
  workspaces,
}: DashboardOverviewProps) {
  const activeWorkspaceId = useAppStore((state) => state.activeWorkspaceId);

  const isAllWorkspaces =
    user.role === 'admin' && activeWorkspaceId === ALL_WORKSPACES_ID;
  const activeWorkspace = isAllWorkspaces
    ? undefined
    : workspaces.find((w) => w.id === activeWorkspaceId) ??
      workspaces.find((w) => w.userId === user.id && w.isDefault) ??
      workspaces.find((w) => w.isDefault) ??
      workspaces[0];

  const modules = getEnabledModules(
    user.role,
    activeWorkspace?.allowedModules,
  );

  const queryWorkspaceId = isAllWorkspaces
    ? ALL_WORKSPACES_ID
    : activeWorkspace?.id;

  const {
    data: summary,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery<DashboardSummary, Error>({
    queryKey: ['dashboard-summary', queryWorkspaceId],
    enabled: Boolean(queryWorkspaceId),
    queryFn: async () => {
      if (!queryWorkspaceId) {
        throw new Error('Không tìm thấy Workspace đang hoạt động.');
      }
      const result = await getDashboardSummaryAction(queryWorkspaceId);
      if (!result.success) {
        throw new Error(result.error);
      }
      return result.data;
    },
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-6 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground">
            <ShieldCheck className="h-3.5 w-3.5" />
            Supabase Auth Session Active
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Xin chào, {user.fullName ?? user.email}
          </h1>
          <p className="text-sm text-muted-foreground">
            Workspace hiện tại:{' '}
            <span className="font-medium text-foreground">
              {isAllWorkspaces
                ? `Tất cả Workspaces (${workspaces.length})`
                : (activeWorkspace?.name ?? 'Personal')}
            </span>{' '}
            · Tài khoản:{' '}
            <span className="font-mono text-xs text-foreground">
              {user.id.slice(0, 8)}...
            </span>
          </p>
        </div>

        <form action={signOutAction}>
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            <LogOut className="h-4 w-4 text-muted-foreground" />
            Đăng xuất
          </button>
        </form>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-card p-5">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-medium uppercase tracking-wider">
              Workspaces
            </span>
            <Briefcase className="h-4 w-4" />
          </div>
          <div className="mt-3 text-2xl font-semibold text-foreground">
            {isLoading ? '—' : (summary?.workspaceCount ?? workspaces.length)}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Cô lập dữ liệu theo tài khoản
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-5">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-medium uppercase tracking-wider">
              Tags trong Workspace
            </span>
            <Tag className="h-4 w-4" />
          </div>
          <div className="mt-3 text-2xl font-semibold text-foreground">
            {isLoading ? '—' : (summary?.tagCount ?? 0)}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Dùng chung xuyên suốt các module
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-5">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-medium uppercase tracking-wider">
              Modules đang bật
            </span>
            <UserCheck className="h-4 w-4" />
          </div>
          <div className="mt-3 text-2xl font-semibold text-foreground">
            {modules.length}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Nạp động từ module-registry.ts
          </p>
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-foreground">
          Modules khả dụng
        </h2>
        {modules.length === 0 ? (
          <EmptyState
            title="Chưa có module nào được kích hoạt"
            description="Hãy đăng ký và bật ít nhất một module trong module-registry.ts để bắt đầu."
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {modules.map((mod) => (
              <Link
                key={mod.id}
                href={mod.route}
                className="group flex flex-col justify-between rounded-xl border border-border bg-card p-5 transition-colors hover:border-ring hover:bg-accent/30"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                    <ModuleIcon name={mod.iconName} className="h-5 w-5" />
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
                </div>
                <div className="mt-4">
                  <h3 className="text-base font-semibold text-foreground">
                    {mod.name}
                  </h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {mod.description}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-foreground">
          Hoạt động gần đây
        </h2>

        {isLoading ? (
          <div className="space-y-2 rounded-xl border border-border bg-card p-4 animate-pulse">
            <div className="h-4 w-2/3 rounded bg-muted" />
            <div className="h-4 w-1/2 rounded bg-muted" />
            <div className="h-4 w-3/4 rounded bg-muted" />
          </div>
        ) : isError ? (
          <ErrorState
            title="Không thể tải hoạt động gần đây"
            message={error.message}
            onRetry={() => {
              void refetch();
            }}
          />
        ) : !summary || summary.recentActivities.length === 0 ? (
          <EmptyState
            icon={Activity}
            title="Chưa có hoạt động nào trong Workspace này"
            description="Các thao tác tạo, sửa hoặc xóa dữ liệu từ các module sẽ được ghi nhận tại đây."
          />
        ) : (
          <div className="divide-y divide-border rounded-xl border border-border bg-card">
            {summary.recentActivities.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-4 px-5 py-3.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">
                    {item.payload.title ?? `${item.entityType} · ${item.action}`}
                  </p>
                  {item.payload.summary && (
                    <p className="truncate text-xs text-muted-foreground">
                      {item.payload.summary}
                    </p>
                  )}
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {new Date(item.createdAt).toLocaleString('vi-VN')}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
