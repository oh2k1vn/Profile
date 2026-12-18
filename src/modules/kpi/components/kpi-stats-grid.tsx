'use client';

import { Bug, Clock, FolderKanban, Headset, Users } from 'lucide-react';
import type { KpiStatsSummary } from '../types';

interface KpiStatsGridProps {
  stats: KpiStatsSummary;
}

export function KpiStatsGrid({ stats }: KpiStatsGridProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div className="rounded-xl border border-border bg-card p-4">
        <div className="flex items-center justify-between text-muted-foreground">
          <span className="text-xs font-medium uppercase tracking-wider">
            PRT / Customer ngoài
          </span>
          <FolderKanban className="h-4 w-4" />
        </div>
        <div className="mt-2 flex items-baseline gap-3">
          <span className="text-2xl font-semibold text-foreground">
            {stats.byCategory.prt}
          </span>
          <span className="text-xs text-muted-foreground">
            PRT · {stats.byCategory.external_customer} Customer ngoài
          </span>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <div className="flex items-center justify-between text-muted-foreground">
          <span className="text-xs font-medium uppercase tracking-wider">
            Support &amp; Bug
          </span>
          <div className="flex items-center gap-1.5">
            <Headset className="h-4 w-4" />
            <Bug className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-2 flex items-baseline gap-3">
          <span className="text-2xl font-semibold text-foreground">
            {stats.byCategory.support + stats.byCategory.bug}
          </span>
          <span className="text-xs text-muted-foreground">
            {stats.byCategory.support} Support · {stats.byCategory.bug} Bug
          </span>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <div className="flex items-center justify-between text-muted-foreground">
          <span className="text-xs font-medium uppercase tracking-wider">
            Tồn đọng kiểm soát
          </span>
          <Users className="h-4 w-4" />
        </div>
        <div className="mt-2 flex items-baseline gap-3">
          <span className="text-2xl font-semibold text-foreground">
            {stats.pendingDevCount + stats.pendingBugFixCount}
          </span>
          <span className="text-xs text-muted-foreground">
            {stats.pendingDevCount} chưa xong Dev · {stats.pendingBugFixCount} đang fix bug
          </span>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <div className="flex items-center justify-between text-muted-foreground">
          <span className="text-xs font-medium uppercase tracking-wider">
            Thời gian TB
          </span>
          <Clock className="h-4 w-4" />
        </div>
        <div className="mt-2 flex items-baseline gap-3">
          <span className="text-2xl font-semibold text-foreground">
            {stats.avgDevDays !== null ? `${stats.avgDevDays}d` : '—'}
          </span>
          <span className="text-xs text-muted-foreground">
            Dev · Fix bug:{' '}
            {stats.avgBugFixDays !== null ? `${stats.avgBugFixDays}d` : '—'}
          </span>
        </div>
      </div>
    </div>
  );
}
