'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, X } from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import {
  DEBT_DIRECTION_META,
  DEBT_STATUS_META,
  DEBT_TYPE_META,
  formatVnd,
} from '../constants';
import { useUpsertDebt } from '../hooks/use-finance';
import {
  debtDirectionValues,
  debtInputSchema,
  debtStatusValues,
  debtTypeValues,
  type DebtInput,
} from '../schemas/finance-schema';
import type { FinanceDebtDTO } from '../types';

interface FinanceDebtDialogProps {
  workspaceId: string;
  initialDebt?: FinanceDebtDTO | null;
  onClose: () => void;
}

export function FinanceDebtDialog({
  workspaceId,
  initialDebt,
  onClose,
}: FinanceDebtDialogProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const mutation = useUpsertDebt();

  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<DebtInput>({
    resolver: zodResolver(debtInputSchema),
    defaultValues: {
      id: initialDebt?.id,
      workspaceId,
      name: initialDebt?.name ?? '',
      debtType: initialDebt?.debtType ?? 'loan',
      direction: initialDebt?.direction ?? 'payable',
      principalAmount: initialDebt?.principalAmount ?? 0,
      remainingAmount: initialDebt?.remainingAmount ?? 0,
      interestRate: initialDebt?.interestRate ?? 0,
      dueDate: initialDebt?.dueDate ?? '',
      status: initialDebt?.status ?? 'active',
      counterparty: initialDebt?.metadata.counterparty ?? '',
      borrowerName: initialDebt?.metadata.borrowerName ?? '',
      loanStartDate: initialDebt?.metadata.loanStartDate ?? '',
      totalInstallments: initialDebt?.metadata.totalInstallments ?? 12,
      paidInstallments: initialDebt?.metadata.paidInstallments ?? 0,
      installmentDueDay: initialDebt?.metadata.installmentDueDay ?? 0,
      earlySettlementFeePct: initialDebt?.metadata.earlySettlementFeePct ?? 4.5,
      creditLimit: initialDebt?.metadata.creditLimit ?? 0,
      statementDay: initialDebt?.metadata.statementDay ?? 0,
      dueDay: initialDebt?.metadata.dueDay ?? 0,
      monthlyInstallment: initialDebt?.metadata.monthlyInstallment ?? 0,
      notes: initialDebt?.metadata.notes ?? '',
    },
  });

  const watchedDebtType = useWatch({ control, name: 'debtType' });
  const watchedRemaining = useWatch({ control, name: 'remainingAmount' });
  const watchedFeePct = useWatch({ control, name: 'earlySettlementFeePct' });

  const safeRemaining = Number.isFinite(watchedRemaining) ? watchedRemaining : 0;
  const safeFeePct = Number.isFinite(watchedFeePct) ? watchedFeePct : 0;
  const settlementFeeAmount = Math.round((safeRemaining * safeFeePct) / 100);
  const totalEarlySettlement = safeRemaining + settlementFeeAmount;

  function onSubmit(values: DebtInput) {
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
      aria-labelledby="debt-dialog-title"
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
          <h2 id="debt-dialog-title" className="text-lg font-semibold text-foreground">
            {initialDebt ? 'Cập nhật khoản nợ / tín dụng' : 'Thêm khoản nợ / tín dụng'}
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
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="debt-name"
                className="block text-xs font-medium text-foreground"
              >
                Tên khoản (VD: Thẻ VPBank, Vay Techcombank, Mượn Nam)
              </label>
              <input
                id="debt-name"
                type="text"
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                {...register('name')}
              />
              {errors.name && (
                <p className="text-xs text-destructive">{errors.name.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="debt-type"
                className="block text-xs font-medium text-foreground"
              >
                Phân loại
              </label>
              <select
                id="debt-type"
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                {...register('debtType')}
              >
                {debtTypeValues.map((dt) => (
                  <option key={dt} value={dt}>
                    {DEBT_TYPE_META[dt].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label
                htmlFor="debt-principal"
                className="block text-xs font-medium text-foreground"
              >
                Số tiền gốc / Ban đầu (VNĐ)
              </label>
              <input
                id="debt-principal"
                type="number"
                min={0}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                {...register('principalAmount', { valueAsNumber: true })}
              />
              {errors.principalAmount && (
                <p className="text-xs text-destructive">
                  {errors.principalAmount.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="debt-remaining"
                className="block text-xs font-medium text-foreground"
              >
                Còn lại chưa trả / thu (VNĐ)
              </label>
              <input
                id="debt-remaining"
                type="number"
                min={0}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                {...register('remainingAmount', { valueAsNumber: true })}
              />
              {errors.remainingAmount && (
                <p className="text-xs text-destructive">
                  {errors.remainingAmount.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="debt-interest"
                className="block text-xs font-medium text-foreground"
              >
                Lãi suất (%/năm)
              </label>
              <input
                id="debt-interest"
                type="number"
                step="0.1"
                min={0}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                {...register('interestRate', { valueAsNumber: true })}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label
                htmlFor="debt-due-date"
                className="block text-xs font-medium text-foreground"
              >
                Ngày đến hạn tiếp theo
              </label>
              <input
                id="debt-due-date"
                type="date"
                className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm text-foreground [color-scheme:dark]"
                {...register('dueDate')}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="debt-status"
                className="block text-xs font-medium text-foreground"
              >
                Trạng thái
              </label>
              <select
                id="debt-status"
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                {...register('status')}
              >
                {debtStatusValues.map((st) => (
                  <option key={st} value={st}>
                    {DEBT_STATUS_META[st].label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="debt-counterparty"
                className="block text-xs font-medium text-foreground"
              >
                Ngân hàng / Người cho vay
              </label>
              <input
                id="debt-counterparty"
                type="text"
                placeholder="VD: VPBank, Anh Nam..."
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                {...register('counterparty')}
              />
            </div>
          </div>

          {watchedDebtType === 'friend_loan' && (
            <div className="space-y-1.5 rounded-xl border border-border bg-background p-4">
              <label
                htmlFor="debt-direction"
                className="block text-xs font-medium text-foreground"
              >
                Chiều khoản mượn vay bạn bè
              </label>
              <select
                id="debt-direction"
                className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground"
                {...register('direction')}
              >
                {debtDirectionValues.map((dir) => (
                  <option key={dir} value={dir}>
                    {dir === 'payable'
                      ? `${DEBT_DIRECTION_META[dir].label} (Mình mượn của bạn bè)`
                      : `${DEBT_DIRECTION_META[dir].label} (Mình cho bạn bè mượn)`}
                  </option>
                ))}
              </select>
            </div>
          )}

          {(watchedDebtType === 'credit_card' ||
            watchedDebtType === 'paylater') && (
            <div className="space-y-3 rounded-xl border border-border bg-background p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {watchedDebtType === 'paylater'
                  ? 'Chi tiết Ví trả sau'
                  : 'Chi tiết Thẻ tín dụng'}
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <label
                    htmlFor="debt-credit-limit"
                    className="block text-xs font-medium text-foreground"
                  >
                    Hạn mức (VNĐ)
                  </label>
                  <input
                    id="debt-credit-limit"
                    type="number"
                    min={0}
                    className="w-full rounded-md border border-input bg-card px-3 py-1.5 text-sm text-foreground"
                    {...register('creditLimit', { valueAsNumber: true })}
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="debt-statement-day"
                    className="block text-xs font-medium text-foreground"
                  >
                    Ngày chốt sao kê (1–31)
                  </label>
                  <input
                    id="debt-statement-day"
                    type="number"
                    min={0}
                    max={31}
                    className="w-full rounded-md border border-input bg-card px-3 py-1.5 text-sm text-foreground"
                    {...register('statementDay', { valueAsNumber: true })}
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="debt-due-day"
                    className="block text-xs font-medium text-foreground"
                  >
                    Ngày hạn thanh toán (1–31)
                  </label>
                  <input
                    id="debt-due-day"
                    type="number"
                    min={0}
                    max={31}
                    className="w-full rounded-md border border-input bg-card px-3 py-1.5 text-sm text-foreground"
                    {...register('dueDay', { valueAsNumber: true })}
                  />
                </div>
              </div>
            </div>
          )}

          {watchedDebtType === 'loan' && (
            <div className="space-y-3 rounded-xl border border-border bg-background p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Chi tiết Vay tín chấp / Trả góp
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <label
                    htmlFor="debt-borrower"
                    className="block text-xs font-medium text-foreground"
                  >
                    Người đứng tên vay
                  </label>
                  <input
                    id="debt-borrower"
                    type="text"
                    placeholder="VD: Nguyễn Văn A"
                    className="w-full rounded-md border border-input bg-card px-3 py-1.5 text-sm text-foreground"
                    {...register('borrowerName')}
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="debt-loan-start"
                    className="block text-xs font-medium text-foreground"
                  >
                    Ngày bắt đầu vay
                  </label>
                  <input
                    id="debt-loan-start"
                    type="date"
                    className="w-full rounded-md border border-input bg-card px-3 py-1.5 text-sm text-foreground [color-scheme:dark]"
                    {...register('loanStartDate')}
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="debt-installment-day"
                    className="block text-xs font-medium text-foreground"
                  >
                    Ngày đóng kỳ hàng tháng (1–31)
                  </label>
                  <input
                    id="debt-installment-day"
                    type="number"
                    min={0}
                    max={31}
                    placeholder="VD: 15"
                    className="w-full rounded-md border border-input bg-card px-3 py-1.5 text-sm text-foreground"
                    {...register('installmentDueDay', { valueAsNumber: true })}
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-4">
                <div className="space-y-1">
                  <label
                    htmlFor="debt-total-installments"
                    className="block text-xs font-medium text-foreground"
                  >
                    Tổng số kỳ (tháng)
                  </label>
                  <input
                    id="debt-total-installments"
                    type="number"
                    min={0}
                    className="w-full rounded-md border border-input bg-card px-3 py-1.5 text-sm text-foreground"
                    {...register('totalInstallments', { valueAsNumber: true })}
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="debt-paid-installments"
                    className="block text-xs font-medium text-foreground"
                  >
                    Đã thanh toán (kỳ)
                  </label>
                  <input
                    id="debt-paid-installments"
                    type="number"
                    min={0}
                    className="w-full rounded-md border border-input bg-card px-3 py-1.5 text-sm text-foreground"
                    {...register('paidInstallments', { valueAsNumber: true })}
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="debt-monthly"
                    className="block text-xs font-medium text-foreground"
                  >
                    Tiền trả mỗi kỳ (VNĐ)
                  </label>
                  <input
                    id="debt-monthly"
                    type="number"
                    min={0}
                    className="w-full rounded-md border border-input bg-card px-3 py-1.5 text-sm text-foreground"
                    {...register('monthlyInstallment', { valueAsNumber: true })}
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="debt-settlement-fee"
                    className="block text-xs font-medium text-foreground"
                  >
                    Phí tất toán sớm (%)
                  </label>
                  <input
                    id="debt-settlement-fee"
                    type="number"
                    step="0.1"
                    min={0}
                    max={50}
                    className="w-full rounded-md border border-input bg-card px-3 py-1.5 text-sm text-foreground"
                    {...register('earlySettlementFeePct', {
                      valueAsNumber: true,
                    })}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs">
                <span className="text-muted-foreground">
                  Dự tính tất toán sớm ({safeFeePct}% phí ={' '}
                  {formatVnd(settlementFeeAmount)}):
                </span>
                <span className="font-semibold text-foreground">
                  Tổng tất toán: {formatVnd(totalEarlySettlement)}
                </span>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="debt-notes"
              className="block text-xs font-medium text-foreground"
            >
              Ghi chú
            </label>
            <textarea
              id="debt-notes"
              rows={2}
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
              {initialDebt ? 'Lưu cập nhật' : 'Thêm mới'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
