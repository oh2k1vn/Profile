'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle, CheckCircle2, Loader2, Settings2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { cn } from '@/core/lib/utils';
import { formatPeriodLabel, PRT_SIZE_META } from '../constants';
import { useUpsertKpiTarget } from '../hooks/use-kpi';
import type { KpiStatsSummary, KpiTargetDTO } from '../types';

interface KpiTargetPanelProps {
  workspaceId: string;
  target: KpiTargetDTO;
  stats: KpiStatsSummary;
}

const targetFormSchema = z.object({
  targetSmall: z.number().int().min(0).max(999),
  targetMedium: z.number().int().min(0).max(999),
  targetLarge: z.number().int().min(0).max(999),
});

type TargetFormValues = z.infer<typeof targetFormSchema>;

export function KpiTargetPanel({
  workspaceId,
  target,
  stats,
}: KpiTargetPanelProps) {
  const [editing, setEditing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const mutation = useUpsertKpiTarget();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<TargetFormValues>({
    resolver: zodResolver(targetFormSchema),
    values: {
      targetSmall: target.targetSmall,
      targetMedium: target.targetMedium,
      targetLarge: target.targetLarge,
    },
  });

  function onSubmit(values: TargetFormValues) {
    setErrorMsg(null);
    mutation.mutate(
      {
        workspaceId,
        periodKey: target.periodKey,
        ...values,
      },
      {
        onSuccess: () => setEditing(false),
        onError: (err) => setErrorMsg(err.message),
      },
    );
  }

  const missingDetails = stats.prtGaps
    .filter((g) => g.missingCount > 0)
    .map((g) => `${g.missingCount} ${PRT_SIZE_META[g.size].label}`);

  return (
    <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-foreground">
            KPI Kỳ vọng PRT — {formatPeriodLabel(target.periodKey)}
          </h2>
          <p className="text-xs text-muted-foreground">
            Đối chiếu số lượng PRT đã xong Dev / Hoàn thành với chỉ tiêu công ty
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            reset({
              targetSmall: target.targetSmall,
              targetMedium: target.targetMedium,
              targetLarge: target.targetLarge,
            });
            setErrorMsg(null);
            setEditing((prev) => !prev);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-accent"
        >
          <Settings2 className="h-3.5 w-3.5" />
          {editing ? 'Đóng cấu hình' : 'Thiết lập KPI kỳ vọng'}
        </button>
      </div>

      {missingDetails.length > 0 && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs text-destructive"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <span className="font-semibold">Cảnh báo thiếu KPI PRT:</span> Hiện
            còn thiếu <span className="font-semibold">{missingDetails.join(', ')}</span>{' '}
            so với kỳ vọng {formatPeriodLabel(target.periodKey)}.
          </div>
        </div>
      )}

      {editing && (
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="grid gap-3 rounded-xl border border-border bg-background p-4 sm:grid-cols-4 sm:items-end"
        >
          <div className="space-y-1">
            <label
              htmlFor="targetSmall"
              className="block text-xs font-medium text-foreground"
            >
              Kỳ vọng Small
            </label>
            <input
              id="targetSmall"
              type="number"
              min={0}
              className="w-full rounded-md border border-input bg-card px-3 py-1.5 text-sm text-foreground"
              {...register('targetSmall', { valueAsNumber: true })}
            />
            {errors.targetSmall && (
              <p className="text-[11px] text-destructive">
                {errors.targetSmall.message}
              </p>
            )}
          </div>

          <div className="space-y-1">
            <label
              htmlFor="targetMedium"
              className="block text-xs font-medium text-foreground"
            >
              Kỳ vọng Medium
            </label>
            <input
              id="targetMedium"
              type="number"
              min={0}
              className="w-full rounded-md border border-input bg-card px-3 py-1.5 text-sm text-foreground"
              {...register('targetMedium', { valueAsNumber: true })}
            />
            {errors.targetMedium && (
              <p className="text-[11px] text-destructive">
                {errors.targetMedium.message}
              </p>
            )}
          </div>

          <div className="space-y-1">
            <label
              htmlFor="targetLarge"
              className="block text-xs font-medium text-foreground"
            >
              Kỳ vọng Large
            </label>
            <input
              id="targetLarge"
              type="number"
              min={0}
              className="w-full rounded-md border border-input bg-card px-3 py-1.5 text-sm text-foreground"
              {...register('targetLarge', { valueAsNumber: true })}
            />
            {errors.targetLarge && (
              <p className="text-[11px] text-destructive">
                {errors.targetLarge.message}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={mutation.isPending}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            {mutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Lưu chỉ tiêu
          </button>

          {errorMsg && (
            <p className="text-xs text-destructive sm:col-span-4">{errorMsg}</p>
          )}
        </form>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        {stats.prtGaps.map((gap) => {
          const meta = PRT_SIZE_META[gap.size];
          const pct =
            gap.target > 0
              ? Math.min(100, Math.round((gap.actualAchieved / gap.target) * 100))
              : gap.actualAchieved > 0
                ? 100
                : 0;
          const isMet = gap.target > 0 && gap.missingCount === 0;

          return (
            <div
              key={gap.size}
              className="rounded-xl border border-border bg-background p-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-foreground">
                  PRT {meta.label}
                </span>
                {gap.missingCount > 0 ? (
                  <span className="rounded-full border border-destructive/30 bg-destructive/10 px-2 py-0.5 text-[11px] font-medium text-destructive">
                    Thiếu {gap.missingCount}
                  </span>
                ) : isMet ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary px-2 py-0.5 text-[11px] font-medium text-secondary-foreground">
                    <CheckCircle2 className="h-3 w-3" />
                    Đạt KPI
                  </span>
                ) : (
                  <span className="text-[11px] text-muted-foreground">
                    Chưa đặt chỉ tiêu
                  </span>
                )}
              </div>

              <div className="mt-3 flex items-baseline justify-between">
                <span className="text-2xl font-semibold text-foreground">
                  {gap.actualAchieved}
                  <span className="text-sm font-normal text-muted-foreground">
                    {' '}
                    / {gap.target}
                  </span>
                </span>
                <span className="text-xs text-muted-foreground">
                  Đang làm: {gap.inProgressCount}
                </span>
              </div>

              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className={cn(
                    'h-full rounded-full transition-all',
                    gap.missingCount > 0 ? 'bg-destructive' : 'bg-primary',
                  )}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
