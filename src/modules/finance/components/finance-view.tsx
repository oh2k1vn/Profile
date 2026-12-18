'use client';

import {
  ArrowDownLeft,
  ArrowUpRight,
  CreditCard,
  Landmark,
  Pencil,
  Plus,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/core/components/states/empty-state';
import { ErrorState } from '@/core/components/states/error-state';
import { PageSkeleton } from '@/core/components/states/page-skeleton';
import { cn } from '@/core/lib/utils';
import { useAppStore } from '@/core/stores/use-app-store';
import {
  DEBT_DIRECTION_META,
  DEBT_STATUS_META,
  DEBT_TYPE_META,
  FINANCE_PAGE_SIZE,
  FLOW_TYPE_META,
  formatVnd,
  getCurrentMonthKey,
  PAYMENT_METHOD_META,
  TRANSACTION_CATEGORY_META,
} from '../constants';
import {
  useDeleteDebt,
  useDeleteTransaction,
  useFinanceOverview,
} from '../hooks/use-finance';
import {
  allTransactionCategoryValues,
  debtTypeValues,
  flowTypeValues,
} from '../schemas/finance-schema';
import type {
  DebtType,
  FinanceDebtDTO,
  FinanceTransactionDTO,
  FlowType,
  TransactionCategory,
} from '../types';
import { FinanceAnalyticsPanel } from './finance-analytics-panel';
import { FinanceDebtDialog } from './finance-debt-dialog';
import { FinanceTransactionDialog } from './finance-transaction-dialog';

export function FinanceView() {
  const activeWorkspaceId = useAppStore((state) => state.activeWorkspaceId);
  const [periodKey, setPeriodKey] = useState(getCurrentMonthKey);
  const [flowType, setFlowType] = useState<FlowType | 'all'>('all');
  const [category, setCategory] = useState<TransactionCategory | 'all'>('all');
  const [debtFilter, setDebtFilter] = useState<DebtType | 'all'>('all');
  const [page, setPage] = useState(1);

  const [txDialogOpen, setTxDialogOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<FinanceTransactionDTO | null>(null);
  const [presetDebt, setPresetDebt] = useState<FinanceDebtDTO | null>(null);

  const [debtDialogOpen, setDebtDialogOpen] = useState(false);
  const [editingDebt, setEditingDebt] = useState<FinanceDebtDTO | null>(null);

  const deleteDebtMutation = useDeleteDebt();
  const deleteTxMutation = useDeleteTransaction();

  const { data, isLoading, isError, error, refetch } = useFinanceOverview({
    workspaceId: activeWorkspaceId ?? '',
    periodKey,
    flowType,
    category,
    page,
    limit: FINANCE_PAGE_SIZE,
  });

  if (!activeWorkspaceId || isLoading) {
    return <PageSkeleton />;
  }

  if (isError) {
    return (
      <ErrorState
        title="Không thể tải dữ liệu tài chính"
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

  const visibleDebts =
    debtFilter === 'all'
      ? data.debts
      : data.debts.filter((d) => d.debtType === debtFilter);

  const totalPages = Math.max(
    1,
    Math.ceil(data.totalTransactions / data.limit),
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Quản lý Tài chính &amp; Công nợ
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Theo dõi nguồn tiền vào/ra, khoản nợ vay, thẻ tín dụng và mượn vay
            bạn bè.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="month"
            aria-label="Chọn tháng thống kê"
            value={periodKey}
            onChange={(e) => {
              setPeriodKey(e.target.value || getCurrentMonthKey());
              setPage(1);
            }}
            className="rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground [color-scheme:dark]"
          />
          <button
            type="button"
            onClick={() => {
              setEditingDebt(null);
              setDebtDialogOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 py-2 text-sm font-medium text-foreground hover:bg-accent"
          >
            <CreditCard className="h-4 w-4" />
            Thêm khoản nợ / thẻ
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingTx(null);
              setPresetDebt(null);
              setTxDialogOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            Ghi nhận thu / chi
          </button>
        </div>
      </div>

      <FinanceAnalyticsPanel analytics={data.analytics} periodKey={periodKey} />

      <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-foreground">
            Sổ Nợ vay, Tín dụng &amp; Mượn vay bạn bè ({visibleDebts.length})
          </h2>

          <div className="flex flex-wrap gap-1 rounded-lg border border-border bg-background p-1">
            <button
              type="button"
              onClick={() => setDebtFilter('all')}
              className={cn(
                'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                debtFilter === 'all'
                  ? 'bg-accent text-accent-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              Tất cả
            </button>
            {debtTypeValues.map((dt) => (
              <button
                key={dt}
                type="button"
                onClick={() => setDebtFilter(dt)}
                className={cn(
                  'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                  debtFilter === dt
                    ? 'bg-accent text-accent-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {DEBT_TYPE_META[dt].shortLabel}
              </button>
            ))}
          </div>
        </div>

        {visibleDebts.length === 0 ? (
          <EmptyState
            icon={Landmark}
            title="Chưa có khoản nợ, thẻ tín dụng hay vay mượn nào"
            description="Thêm khoản nợ vay, thẻ tín dụng hoặc khoản mượn bạn bè để theo dõi dư nợ và ngày đến hạn."
            action={
              <button
                type="button"
                onClick={() => {
                  setEditingDebt(null);
                  setDebtDialogOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
              >
                <Plus className="h-4 w-4" />
                Thêm khoản đầu tiên
              </button>
            }
          />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {visibleDebts.map((debt) => {
              const typeMeta = DEBT_TYPE_META[debt.debtType];
              const dirMeta = DEBT_DIRECTION_META[debt.direction];
              const statusMeta = DEBT_STATUS_META[debt.status];
              const paidPct =
                debt.principalAmount > 0
                  ? Math.min(
                      100,
                      Math.round(
                        ((debt.principalAmount - debt.remainingAmount) /
                          debt.principalAmount) *
                          100,
                      ),
                    )
                  : 0;

              return (
                <div
                  key={debt.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-background p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-semibold text-foreground">
                          {debt.name}
                        </span>
                        <span className="rounded border border-border bg-card px-1.5 py-0.5 text-[11px] text-muted-foreground">
                          {typeMeta.shortLabel}
                        </span>
                        <span
                          className={cn(
                            'rounded-full border px-2 py-0.5 text-[11px] font-medium',
                            dirMeta.badgeClass,
                          )}
                        >
                          {dirMeta.label}
                        </span>
                        <span
                          className={cn(
                            'rounded-full border px-2 py-0.5 text-[11px] font-medium',
                            statusMeta.badgeClass,
                          )}
                        >
                          {statusMeta.label}
                        </span>
                      </div>

                      <div className="text-xs text-muted-foreground">
                        {debt.metadata.counterparty
                          ? `Bên liên quan: ${debt.metadata.counterparty} · `
                          : ''}
                        {debt.interestRate > 0
                          ? `Lãi: ${debt.interestRate}%/năm · `
                          : ''}
                        {debt.dueDate ? `Hạn: ${debt.dueDate}` : 'Chưa đặt hạn'}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        aria-label="Sửa khoản nợ"
                        onClick={() => {
                          setEditingDebt(debt);
                          setDebtDialogOpen(true);
                        }}
                        className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Xóa khoản nợ"
                        disabled={deleteDebtMutation.isPending}
                        onClick={() => {
                          deleteDebtMutation.mutate({
                            id: debt.id,
                            workspaceId: activeWorkspaceId,
                          });
                        }}
                        className="rounded-md p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="text-muted-foreground">
                        Còn lại:{' '}
                        <span className="text-sm font-semibold text-foreground">
                          {formatVnd(debt.remainingAmount)}
                        </span>
                      </span>
                      <span className="text-muted-foreground">
                        Gốc: {formatVnd(debt.principalAmount)}
                      </span>
                    </div>

                    {debt.debtType === 'loan' && (
                      <div className="space-y-1 rounded-lg border border-border bg-card/60 p-2.5 text-[11px] text-muted-foreground">
                        <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5">
                          <span>
                            Đứng tên:{' '}
                            <span className="font-medium text-foreground">
                              {debt.metadata.borrowerName || 'Chưa rõ'}
                            </span>
                          </span>
                          <span>
                            Bắt đầu: {debt.metadata.loanStartDate ?? '—'} · Đóng
                            ngày{' '}
                            {debt.metadata.installmentDueDay
                              ? `${debt.metadata.installmentDueDay} hàng tháng`
                              : '—'}
                          </span>
                        </div>
                        <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5">
                          <span>
                            Tiến độ:{' '}
                            <span className="font-medium text-foreground">
                              Đã trả {debt.metadata.paidInstallments ?? 0} /{' '}
                              {debt.metadata.totalInstallments ?? '—'} kỳ
                            </span>
                            {debt.metadata.totalInstallments
                              ? ` (Còn ${Math.max(0, debt.metadata.totalInstallments - (debt.metadata.paidInstallments ?? 0))} kỳ)`
                              : ''}
                          </span>
                          {debt.metadata.monthlyInstallment ? (
                            <span>
                              Mỗi kỳ:{' '}
                              {formatVnd(debt.metadata.monthlyInstallment)}
                            </span>
                          ) : null}
                        </div>
                        {debt.remainingAmount > 0 && (
                          <div className="flex justify-between border-t border-border pt-1 text-foreground">
                            <span>
                              Tất toán tổng vay (phí{' '}
                              {debt.metadata.earlySettlementFeePct ?? 4.5}%):
                            </span>
                            <span className="font-semibold">
                              {formatVnd(
                                debt.remainingAmount +
                                  Math.round(
                                    (debt.remainingAmount *
                                      (debt.metadata.earlySettlementFeePct ??
                                        4.5)) /
                                      100,
                                  ),
                              )}
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    {(debt.debtType === 'credit_card' ||
                      debt.debtType === 'paylater') &&
                      debt.metadata.creditLimit &&
                      debt.metadata.creditLimit > 0 && (
                        <div className="text-[11px] text-muted-foreground">
                          Hạn mức: {formatVnd(debt.metadata.creditLimit)} · Sao
                          kê ngày {debt.metadata.statementDay ?? '—'} · Hạn
                          thanh toán ngày {debt.metadata.dueDay ?? '—'}
                        </div>
                      )}

                    {debt.principalAmount > 0 && (
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary transition-all"
                          style={{ width: `${paidPct}%` }}
                        />
                      </div>
                    )}

                    {debt.status !== 'paid_off' && debt.remainingAmount > 0 && (
                      <div className="flex justify-end pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTx(null);
                            setPresetDebt(debt);
                            setTxDialogOpen(true);
                          }}
                          className="rounded-md border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-accent"
                        >
                          {debt.direction === 'receivable'
                            ? 'Ghi nhận thu nợ'
                            : 'Trả nợ ngay'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-foreground">
            Lịch sử Nguồn tiền vào / ra ({data.totalTransactions})
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Lọc luồng tiền"
              value={flowType}
              onChange={(e) => {
                setFlowType(e.target.value as FlowType | 'all');
                setPage(1);
              }}
              className="rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-foreground"
            >
              <option value="all">Tất cả thu / chi</option>
              {flowTypeValues.map((ft) => (
                <option key={ft} value={ft}>
                  {FLOW_TYPE_META[ft].label}
                </option>
              ))}
            </select>

            <select
              aria-label="Lọc danh mục"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value as TransactionCategory | 'all');
                setPage(1);
              }}
              className="rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-foreground"
            >
              <option value="all">Tất cả danh mục</option>
              {allTransactionCategoryValues.map((cat) => (
                <option key={cat} value={cat}>
                  {TRANSACTION_CATEGORY_META[cat].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {data.transactions.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title="Chưa có giao dịch nào trong tháng này"
            description="Hãy ghi nhận nguồn tiền vào (lương, dự án) hoặc nguồn tiền ra (chi tiêu, trả nợ) để xem thống kê chi tiết."
            action={
              <button
                type="button"
                onClick={() => {
                  setEditingTx(null);
                  setPresetDebt(null);
                  setTxDialogOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
              >
                <Plus className="h-4 w-4" />
                Ghi nhận giao dịch đầu tiên
              </button>
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs uppercase text-muted-foreground">
                    <th className="py-2.5 pr-4 font-medium">Ngày</th>
                    <th className="py-2.5 pr-4 font-medium">Mô tả</th>
                    <th className="py-2.5 pr-4 font-medium">Danh mục</th>
                    <th className="py-2.5 pr-4 font-medium">Số tiền</th>
                    <th className="py-2.5 text-right font-medium">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.transactions.map((tx) => {
                    const catMeta = TRANSACTION_CATEGORY_META[tx.category];
                    const isIncome = tx.flowType === 'income';
                    return (
                      <tr key={tx.id}>
                        <td className="py-3 pr-4 text-xs text-muted-foreground">
                          {tx.transactionDate}
                        </td>
                        <td className="py-3 pr-4">
                          <div className="font-medium text-foreground">
                            {tx.title}
                          </div>
                          {tx.metadata.paymentMethod && (
                            <div className="text-xs text-muted-foreground">
                              {PAYMENT_METHOD_META[tx.metadata.paymentMethod]}
                            </div>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          <span className="inline-flex items-center gap-1 rounded-md border border-border bg-secondary px-2 py-0.5 text-xs text-secondary-foreground">
                            {isIncome ? (
                              <ArrowDownLeft className="h-3 w-3" />
                            ) : (
                              <ArrowUpRight className="h-3 w-3" />
                            )}
                            {catMeta.label}
                          </span>
                        </td>
                        <td
                          className={cn(
                            'py-3 pr-4 font-semibold',
                            isIncome ? 'text-foreground' : 'text-destructive',
                          )}
                        >
                          {isIncome ? '+' : '-'}
                          {formatVnd(tx.amount)}
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              aria-label="Sửa giao dịch"
                              onClick={() => {
                                setPresetDebt(null);
                                setEditingTx(tx);
                                setTxDialogOpen(true);
                              }}
                              className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label="Xóa giao dịch"
                              disabled={deleteTxMutation.isPending}
                              onClick={() => {
                                deleteTxMutation.mutate({
                                  id: tx.id,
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

      {debtDialogOpen && (
        <FinanceDebtDialog
          workspaceId={activeWorkspaceId}
          initialDebt={editingDebt}
          onClose={() => {
            setDebtDialogOpen(false);
            setEditingDebt(null);
          }}
        />
      )}

      {txDialogOpen && (
        <FinanceTransactionDialog
          workspaceId={activeWorkspaceId}
          debts={data.debts}
          initialTransaction={editingTx}
          presetDebt={presetDebt}
          onClose={() => {
            setTxDialogOpen(false);
            setEditingTx(null);
            setPresetDebt(null);
          }}
        />
      )}
    </div>
  );
}
