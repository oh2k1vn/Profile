'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, X } from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import {
  getTodayIsoDate,
  KPI_CATEGORY_META,
  KPI_STATUS_META,
  parsePeriodKey,
  PRT_SIZE_META,
  QUARTER_OPTIONS,
} from '../constants';
import { useUpsertKpiItem } from '../hooks/use-kpi';
import {
  kpiCategoryValues,
  kpiItemInputSchema,
  kpiStatusValues,
  prtSizeValues,
  type KpiItemInput,
} from '../schemas/kpi-schema';
import type { KpiItemDTO } from '../types';

interface KpiItemFormDialogProps {
  workspaceId: string;
  defaultPeriodKey: string;
  initialItem?: KpiItemDTO | null;
  onClose: () => void;
}

export function KpiItemFormDialog({
  workspaceId,
  defaultPeriodKey,
  initialItem,
  onClose,
}: KpiItemFormDialogProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const mutation = useUpsertKpiItem();

  const {
    control,
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<KpiItemInput>({
    resolver: zodResolver(kpiItemInputSchema),
    defaultValues: {
      id: initialItem?.id,
      workspaceId,
      title: initialItem?.title ?? '',
      category: initialItem?.category ?? 'prt',
      prtSize: initialItem?.prtSize ?? 'small',
      status: initialItem?.status ?? 'todo',
      periodKey: initialItem?.periodKey ?? defaultPeriodKey,
      startedAt: initialItem?.startedAt ?? '',
      devCompletedAt: initialItem?.devCompletedAt ?? '',
      bugFixedAt: initialItem?.bugFixedAt ?? '',
      prdUrl: initialItem?.metadata.prdUrl ?? '',
      bugUrl: initialItem?.metadata.bugUrl ?? '',
      utaUrl: initialItem?.metadata.utaUrl ?? '',
      customerName: initialItem?.metadata.customerName ?? '',
      notes: initialItem?.metadata.notes ?? '',
    },
  });

  const watchedCategory = useWatch({ control, name: 'category' });
  const watchedPeriodKey = useWatch({ control, name: 'periodKey' });
  const watchedStartedAt = useWatch({ control, name: 'startedAt' });
  const watchedDevCompletedAt = useWatch({ control, name: 'devCompletedAt' });
  const parsedPeriod = parsePeriodKey(watchedPeriodKey);
  const currentYear = new Date().getFullYear();
  const yearOptions = [
    currentYear - 1,
    currentYear,
    currentYear + 1,
  ];
  if (!yearOptions.includes(parsedPeriod.year)) {
    yearOptions.push(parsedPeriod.year);
    yearOptions.sort((a, b) => a - b);
  }

  function onSubmit(values: KpiItemInput) {
    setServerError(null);
    mutation.mutate(values, {
      onSuccess: () => onClose(),
      onError: (err) => setServerError(err.message),
    });
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="kpi-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm"
      onClick={() => {
        if (!mutation.isPending) {
          onClose();
        }
      }}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 id="kpi-dialog-title" className="text-lg font-semibold text-foreground">
            {initialItem ? 'Cập nhật mục KPI' : 'Thêm mục KPI mới'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={mutation.isPending}
            aria-label="Đóng"
            className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <label
              htmlFor="kpi-title"
              className="block text-sm font-medium text-foreground"
            >
              Tên công việc / Dự án
            </label>
            <input
              id="kpi-title"
              type="text"
              placeholder="VD: PRT Thanh toán QR, Support tích hợp Webhook..."
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
              {...register('title')}
            />
            {errors.title && (
              <p className="text-xs text-destructive">{errors.title.message}</p>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label
                htmlFor="kpi-category"
                className="block text-xs font-medium text-foreground"
              >
                Loại công việc
              </label>
              <select
                id="kpi-category"
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                {...register('category')}
              >
                {kpiCategoryValues.map((cat) => (
                  <option key={cat} value={cat}>
                    {KPI_CATEGORY_META[cat].label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="kpi-status"
                className="block text-xs font-medium text-foreground"
              >
                Trạng thái
              </label>
              <select
                id="kpi-status"
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                {...register('status')}
              >
                {kpiStatusValues.map((st) => (
                  <option key={st} value={st}>
                    {KPI_STATUS_META[st].label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-foreground">
                Kỳ KPI (Quý / Năm)
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                <select
                  aria-label="Quý KPI"
                  value={`Q${parsedPeriod.quarter}`}
                  onChange={(e) =>
                    setValue(
                      'periodKey',
                      `${parsedPeriod.year}-${e.target.value}`,
                      { shouldValidate: true },
                    )
                  }
                  className="rounded-md border border-input bg-background px-2.5 py-2 text-sm text-foreground"
                >
                  {QUARTER_OPTIONS.map((q) => (
                    <option key={q.code} value={q.code}>
                      {q.code}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Năm KPI"
                  value={parsedPeriod.year}
                  onChange={(e) =>
                    setValue(
                      'periodKey',
                      `${e.target.value}-Q${parsedPeriod.quarter}`,
                      { shouldValidate: true },
                    )
                  }
                  className="rounded-md border border-input bg-background px-2.5 py-2 text-sm text-foreground"
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
              {errors.periodKey && (
                <p className="text-xs text-destructive">
                  {errors.periodKey.message}
                </p>
              )}
            </div>
          </div>

          {watchedCategory === 'prt' && (
            <div className="space-y-3 rounded-xl border border-border bg-background p-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="kpi-prt-size"
                  className="block text-xs font-medium text-foreground"
                >
                  Phân loại PRT (Bắt buộc)
                </label>
                <select
                  id="kpi-prt-size"
                  className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground"
                  {...register('prtSize')}
                >
                  {prtSizeValues.map((size) => (
                    <option key={size} value={size}>
                      {PRT_SIZE_META[size].label} —{' '}
                      {PRT_SIZE_META[size].description}
                    </option>
                  ))}
                </select>
                {errors.prtSize && (
                  <p className="text-xs text-destructive">
                    {errors.prtSize.message}
                  </p>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <label
                    htmlFor="kpi-prd-url"
                    className="block text-xs font-medium text-foreground"
                  >
                    Link PRD
                  </label>
                  <input
                    id="kpi-prd-url"
                    type="url"
                    placeholder="https://..."
                    className="w-full rounded-md border border-input bg-card px-2.5 py-1.5 text-xs text-foreground"
                    {...register('prdUrl')}
                  />
                  {errors.prdUrl && (
                    <p className="text-[11px] text-destructive">
                      {errors.prdUrl.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="kpi-bug-url"
                    className="block text-xs font-medium text-foreground"
                  >
                    Link Bug
                  </label>
                  <input
                    id="kpi-bug-url"
                    type="url"
                    placeholder="https://..."
                    className="w-full rounded-md border border-input bg-card px-2.5 py-1.5 text-xs text-foreground"
                    {...register('bugUrl')}
                  />
                  {errors.bugUrl && (
                    <p className="text-[11px] text-destructive">
                      {errors.bugUrl.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="kpi-uta-url"
                    className="block text-xs font-medium text-foreground"
                  >
                    Link UTA
                  </label>
                  <input
                    id="kpi-uta-url"
                    type="url"
                    placeholder="https://..."
                    className="w-full rounded-md border border-input bg-card px-2.5 py-1.5 text-xs text-foreground"
                    {...register('utaUrl')}
                  />
                  {errors.utaUrl && (
                    <p className="text-[11px] text-destructive">
                      {errors.utaUrl.message}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {watchedCategory === 'external_customer' && (
            <div className="space-y-1.5">
              <label
                htmlFor="kpi-customer-name"
                className="block text-xs font-medium text-foreground"
              >
                Tên khách hàng / Đối tác
              </label>
              <input
                id="kpi-customer-name"
                type="text"
                placeholder="VD: Công ty ABC..."
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                {...register('customerName')}
              />
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="kpi-started-at"
                  className="block text-xs font-medium text-foreground"
                >
                  Ngày bắt đầu
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setValue('startedAt', getTodayIsoDate(), {
                      shouldValidate: true,
                    })
                  }
                  className="text-[11px] text-muted-foreground hover:text-foreground"
                >
                  Hôm nay
                </button>
              </div>
              <input
                id="kpi-started-at"
                type="date"
                className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm text-foreground [color-scheme:dark]"
                {...register('startedAt')}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="kpi-dev-completed-at"
                  className="block text-xs font-medium text-foreground"
                >
                  Ngày hoàn thành Dev
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setValue('devCompletedAt', getTodayIsoDate(), {
                      shouldValidate: true,
                    })
                  }
                  className="text-[11px] text-muted-foreground hover:text-foreground"
                >
                  Hôm nay
                </button>
              </div>
              <input
                id="kpi-dev-completed-at"
                type="date"
                min={watchedStartedAt || undefined}
                className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm text-foreground [color-scheme:dark]"
                {...register('devCompletedAt')}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="kpi-bug-fixed-at"
                  className="block text-xs font-medium text-foreground"
                >
                  Ngày xong Fix Bug
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setValue('bugFixedAt', getTodayIsoDate(), {
                      shouldValidate: true,
                    })
                  }
                  className="text-[11px] text-muted-foreground hover:text-foreground"
                >
                  Hôm nay
                </button>
              </div>
              <input
                id="kpi-bug-fixed-at"
                type="date"
                min={watchedDevCompletedAt || watchedStartedAt || undefined}
                className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm text-foreground [color-scheme:dark]"
                {...register('bugFixedAt')}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="kpi-notes"
              className="block text-xs font-medium text-foreground"
            >
              Ghi chú
            </label>
            <textarea
              id="kpi-notes"
              rows={2}
              placeholder="Ghi chú thêm về tiến độ hoặc vướng mắc..."
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
              {...register('notes')}
            />
          </div>

          {serverError && (
            <div
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              {serverError}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={mutation.isPending}
              className="rounded-md border border-border bg-background px-4 py-2 text-sm font-medium text-foreground hover:bg-accent disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={mutation.isPending}
              className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
            >
              {mutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {initialItem ? 'Lưu cập nhật' : 'Tạo mới'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
