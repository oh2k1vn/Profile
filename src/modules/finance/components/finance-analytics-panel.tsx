'use client';

import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CreditCard,
  Landmark,
  TrendingUp,
  Users,
} from 'lucide-react';
import { cn } from '@/core/lib/utils';
import {
  DEBT_TYPE_META,
  formatVnd,
  TRANSACTION_CATEGORY_META,
} from '../constants';
import type { FinanceAnalytics } from '../types';

interface FinanceAnalyticsPanelProps {
  analytics: FinanceAnalytics;
  periodKey: string;
}

export function FinanceAnalyticsPanel({
  analytics,
  periodKey,
}: FinanceAnalyticsPanelProps) {
  return (
    <div className="space-y-4">
      {analytics.dueAlerts.length > 0 && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs text-destructive"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="space-y-1">
            <div className="font-semibold">
              Cảnh báo khoản nợ / tín dụng sắp đến hạn hoặc quá hạn:
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {analytics.dueAlerts.map((alert) => (
                <span key={alert.id}>
                  <span className="font-medium">{alert.name}</span> (
                  {DEBT_TYPE_META[alert.debtType].shortLabel}):{' '}
                  {formatVnd(alert.remainingAmount)} —{' '}
                  {alert.daysUntilDue < 0
                    ? `Quá hạn ${Math.abs(alert.daysUntilDue)} ngày`
                    : alert.daysUntilDue === 0
                      ? 'Đến hạn hôm nay'
                      : `Còn ${alert.daysUntilDue} ngày`}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-medium uppercase tracking-wider">
              Nguồn tiền vào ({periodKey})
            </span>
            <ArrowDownLeft className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-foreground">
            {formatVnd(analytics.totalIncome)}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {analytics.incomeBreakdown.length} nhóm nguồn thu
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-medium uppercase tracking-wider">
              Nguồn tiền ra ({periodKey})
            </span>
            <ArrowUpRight className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-foreground">
            {formatVnd(analytics.totalExpense)}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Trả nợ: {formatVnd(analytics.debtRepaymentTotal)}
            {analytics.debtToIncomePct !== null
              ? ` (${analytics.debtToIncomePct}% thu nhập)`
              : ''}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-medium uppercase tracking-wider">
              Dòng tiền ròng
            </span>
            <TrendingUp className="h-4 w-4" />
          </div>
          <div
            className={cn(
              'mt-2 text-2xl font-semibold',
              analytics.netCashflow < 0 ? 'text-destructive' : 'text-foreground',
            )}
          >
            {formatVnd(analytics.netCashflow)}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {analytics.savingsRatePct !== null
              ? `Tỷ lệ giữ lại: ${analytics.savingsRatePct}%`
              : 'Chưa có dữ liệu thu nhập'}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-medium uppercase tracking-wider">
              Tổng Nợ phải trả
            </span>
            <Landmark className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-foreground">
            {formatVnd(analytics.totalPayable)}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Cho bạn bè mượn: {formatVnd(analytics.totalFriendReceivable)}
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground">
              Cơ cấu công nợ &amp; tín dụng
            </h3>
            <CreditCard className="h-4 w-4 text-muted-foreground" />
          </div>
          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <Landmark className="h-3.5 w-3.5" />
                Vay tín chấp
              </span>
              <span className="font-medium text-foreground">
                {formatVnd(analytics.totalLoanPayable)}
              </span>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <CreditCard className="h-3.5 w-3.5" />
                  Tín dụng
                </span>
                <span className="font-medium text-foreground">
                  {formatVnd(analytics.totalCreditPayable)}
                </span>
              </div>
              {analytics.totalCreditLimit > 0 && (
                <div className="text-[11px] text-muted-foreground">
                  Hạn mức: {formatVnd(analytics.totalCreditLimit)} (Đã dùng{' '}
                  {analytics.creditUtilizationPct ?? 0}%)
                </div>
              )}
            </div>

            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <CreditCard className="h-3.5 w-3.5" />
                Ví trả sau
              </span>
              <span className="font-medium text-foreground">
                {formatVnd(analytics.totalPaylaterPayable)}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <Users className="h-3.5 w-3.5" />
                Vay ngoài (Phải trả)
              </span>
              <span className="font-medium text-foreground">
                {formatVnd(analytics.totalFriendPayable)}
              </span>
            </div>

            <div className="flex items-center justify-between border-t border-border pt-2">
              <span className="text-muted-foreground">
                Cho bạn bè mượn (Cần thu)
              </span>
              <span className="font-medium text-foreground">
                {formatVnd(analytics.totalFriendReceivable)}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4">
          <h3 className="mb-3 text-sm font-semibold text-foreground">
            Phân bổ Nguồn tiền vào
          </h3>
          {analytics.incomeBreakdown.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Chưa có nguồn tiền vào trong tháng {periodKey}.
            </p>
          ) : (
            <div className="space-y-2.5">
              {analytics.incomeBreakdown.slice(0, 5).map((item) => (
                <div key={item.category} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-foreground">
                      {TRANSACTION_CATEGORY_META[item.category].label}
                    </span>
                    <span className="text-muted-foreground">
                      {formatVnd(item.amount)} ({item.percentage}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${Math.min(100, item.percentage)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-border bg-card p-4">
          <h3 className="mb-3 text-sm font-semibold text-foreground">
            Phân bổ Nguồn tiền ra
          </h3>
          {analytics.expenseBreakdown.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Chưa có nguồn tiền ra trong tháng {periodKey}.
            </p>
          ) : (
            <div className="space-y-2.5">
              {analytics.expenseBreakdown.slice(0, 5).map((item) => (
                <div key={item.category} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-foreground">
                      {TRANSACTION_CATEGORY_META[item.category].label}
                    </span>
                    <span className="text-muted-foreground">
                      {formatVnd(item.amount)} ({item.percentage}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-destructive"
                      style={{ width: `${Math.min(100, item.percentage)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
