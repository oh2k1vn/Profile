'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, X } from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import {
  FLOW_TYPE_META,
  getTodayDateString,
  PAYMENT_METHOD_META,
  TRANSACTION_CATEGORY_META,
} from '../constants';
import { useUpsertTransaction } from '../hooks/use-finance';
import {
  expenseCategoryValues,
  flowTypeValues,
  incomeCategoryValues,
  paymentMethodValues,
  transactionInputSchema,
  type TransactionInput,
} from '../schemas/finance-schema';
import type {
  FinanceDebtDTO,
  FinanceTransactionDTO,
  TransactionCategory,
} from '../types';

interface FinanceTransactionDialogProps {
  workspaceId: string;
  debts: FinanceDebtDTO[];
  initialTransaction?: FinanceTransactionDTO | null;
  presetDebt?: FinanceDebtDTO | null;
  onClose: () => void;
}

function resolvePresetDefaults(presetDebt?: FinanceDebtDTO | null): {
  flowType: 'income' | 'expense';
  category: TransactionCategory;
  title: string;
  amount: number;
  debtId: string;
} {
  if (!presetDebt) {
    return {
      flowType: 'expense',
      category: 'living',
      title: '',
      amount: 0,
      debtId: '',
    };
  }
  if (presetDebt.direction === 'receivable') {
    return {
      flowType: 'income',
      category: 'debt_collection',
      title: `Thu hồi nợ: ${presetDebt.name}`,
      amount: presetDebt.remainingAmount,
      debtId: presetDebt.id,
    };
  }
  const category: TransactionCategory =
    presetDebt.debtType === 'credit_card'
      ? 'credit_payment'
      : presetDebt.debtType === 'paylater'
        ? 'paylater_payment'
        : presetDebt.debtType === 'friend_loan'
          ? 'friend_repayment'
          : 'debt_repayment';

  return {
    flowType: 'expense',
    category,
    title: `Trả nợ: ${presetDebt.name}`,
    amount:
      presetDebt.metadata.monthlyInstallment &&
      presetDebt.metadata.monthlyInstallment > 0
        ? Math.min(presetDebt.metadata.monthlyInstallment, presetDebt.remainingAmount)
        : presetDebt.remainingAmount,
    debtId: presetDebt.id,
  };
}

export function FinanceTransactionDialog({
  workspaceId,
  debts,
  initialTransaction,
  presetDebt,
  onClose,
}: FinanceTransactionDialogProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const mutation = useUpsertTransaction();
  const preset = resolvePresetDefaults(presetDebt);

  const {
    control,
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<TransactionInput>({
    resolver: zodResolver(transactionInputSchema),
    defaultValues: {
      id: initialTransaction?.id,
      workspaceId,
      debtId: initialTransaction?.debtId ?? preset.debtId,
      title: initialTransaction?.title ?? preset.title,
      flowType: initialTransaction?.flowType ?? preset.flowType,
      category: initialTransaction?.category ?? preset.category,
      amount: initialTransaction?.amount ?? preset.amount,
      transactionDate:
        initialTransaction?.transactionDate ?? getTodayDateString(),
      paymentMethod:
        initialTransaction?.metadata.paymentMethod ?? 'bank_transfer',
      referenceNote: initialTransaction?.metadata.referenceNote ?? '',
    },
  });

  const watchedFlowType = useWatch({ control, name: 'flowType' });
  const watchedCategory = useWatch({ control, name: 'category' });

  const categoryOptions: readonly TransactionCategory[] =
    watchedFlowType === 'income' ? incomeCategoryValues : expenseCategoryValues;

  const isDebtRelated = TRANSACTION_CATEGORY_META[watchedCategory]?.isDebtRelated;
  const activeDebts = debts.filter((d) => d.status !== 'paid_off');

  function onSubmit(values: TransactionInput) {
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
      aria-labelledby="tx-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm"
      onClick={() => {
        if (!mutation.isPending) {
          onClose();
        }
      }}
    >
      <div
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 id="tx-dialog-title" className="text-lg font-semibold text-foreground">
            {initialTransaction ? 'Cập nhật giao dịch' : 'Ghi nhận nguồn tiền'}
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
                htmlFor="tx-flow"
                className="block text-xs font-medium text-foreground"
              >
                Luồng tiền
              </label>
              <select
                id="tx-flow"
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                {...register('flowType', {
                  onChange: (e) => {
                    const nextFlow = e.target.value as 'income' | 'expense';
                    setValue(
                      'category',
                      nextFlow === 'income' ? 'salary' : 'living',
                    );
                  },
                })}
              >
                {flowTypeValues.map((ft) => (
                  <option key={ft} value={ft}>
                    {FLOW_TYPE_META[ft].label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="tx-category"
                className="block text-xs font-medium text-foreground"
              >
                Danh mục
              </label>
              <select
                id="tx-category"
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                {...register('category')}
              >
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat}>
                    {TRANSACTION_CATEGORY_META[cat].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="tx-title"
              className="block text-xs font-medium text-foreground"
            >
              Mô tả giao dịch
            </label>
            <input
              id="tx-title"
              type="text"
              placeholder="VD: Lương tháng 12, Thanh toán thẻ VPBank..."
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
                htmlFor="tx-amount"
                className="block text-xs font-medium text-foreground"
              >
                Số tiền (VNĐ)
              </label>
              <input
                id="tx-amount"
                type="number"
                min={1}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                {...register('amount', { valueAsNumber: true })}
              />
              {errors.amount && (
                <p className="text-xs text-destructive">
                  {errors.amount.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="tx-date"
                className="block text-xs font-medium text-foreground"
              >
                Ngày giao dịch
              </label>
              <input
                id="tx-date"
                type="date"
                className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm text-foreground [color-scheme:dark]"
                {...register('transactionDate')}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="tx-method"
                className="block text-xs font-medium text-foreground"
              >
                Phương thức
              </label>
              <select
                id="tx-method"
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                {...register('paymentMethod')}
              >
                {paymentMethodValues.map((pm) => (
                  <option key={pm} value={pm}>
                    {PAYMENT_METHOD_META[pm]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {isDebtRelated && activeDebts.length > 0 && (
            <div className="space-y-1.5 rounded-xl border border-border bg-background p-4">
              <label
                htmlFor="tx-debt-id"
                className="block text-xs font-medium text-foreground"
              >
                Liên kết khoản nợ / thẻ tín dụng (Tự động trừ dư nợ)
              </label>
              <select
                id="tx-debt-id"
                className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground"
                {...register('debtId')}
              >
                <option value="">-- Không liên kết --</option>
                {activeDebts.map((debt) => (
                  <option key={debt.id} value={debt.id}>
                    {debt.name} (Còn: {new Intl.NumberFormat('vi-VN').format(debt.remainingAmount)} ₫)
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="tx-note"
              className="block text-xs font-medium text-foreground"
            >
              Ghi chú (tùy chọn)
            </label>
            <input
              id="tx-note"
              type="text"
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
              {...register('referenceNote')}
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
              {initialTransaction ? 'Lưu cập nhật' : 'Ghi nhận'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
