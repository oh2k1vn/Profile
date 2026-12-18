'use server';

import { and, desc, eq, type SQL } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getRequiredSessionUser } from '@/core/auth/session';
import { getDb, isDrizzleConfigured } from '@/core/db';
import { scopeByOwner } from '@/core/db/helpers';
import { activityLogs } from '@/core/db/schema/core';
import {
  actionError,
  actionSuccess,
  type ActionResult,
} from '@/core/types/action-result';
import { createSupabaseServerClient } from '@/core/utils/supabase/server';
import { FINANCE_PAGE_SIZE, TRANSACTION_CATEGORY_META } from '../constants';
import {
  allTransactionCategoryValues,
  debtDirectionValues,
  debtInputSchema,
  debtMetadataSchema,
  debtStatusValues,
  debtTypeValues,
  financeDebts,
  financeTransactions,
  flowTypeValues,
  transactionInputSchema,
  transactionMetadataSchema,
  type DebtInput,
  type TransactionInput,
} from '../schemas/finance-schema';
import type {
  CategoryBreakdownItem,
  DebtAlertItem,
  DebtDirection,
  DebtStatus,
  DebtType,
  FinanceAnalytics,
  FinanceDebtDTO,
  FinanceFilterParams,
  FinanceOverviewResult,
  FinanceTransactionDTO,
  FlowType,
  TransactionCategory,
} from '../types';

const filterSchema = z.object({
  workspaceId: z.string().uuid('Workspace ID không hợp lệ'),
  periodKey: z.string().regex(/^\d{4}-\d{2}$/, 'Kỳ phải có định dạng YYYY-MM'),
  flowType: z.enum([...flowTypeValues, 'all']).optional().default('all'),
  category: z
    .enum([...allTransactionCategoryValues, 'all'])
    .optional()
    .default('all'),
  page: z.number().int().min(1).optional().default(1),
  limit: z.number().int().min(1).max(50).optional().default(FINANCE_PAGE_SIZE),
});

const deleteSchema = z.object({
  id: z.string().uuid(),
  workspaceId: z.string().uuid(),
});

interface SupabaseDebtRow {
  id: string;
  workspace_id: string;
  name: string;
  debt_type: string;
  direction: string;
  principal_amount: number;
  remaining_amount: number;
  interest_rate: string | number;
  due_date: string | null;
  status: string;
  metadata: unknown;
  created_at: string;
  updated_at: string;
}

interface SupabaseTransactionRow {
  id: string;
  workspace_id: string;
  debt_id: string | null;
  title: string;
  flow_type: string;
  category: string;
  amount: number;
  transaction_date: string;
  period_key: string;
  metadata: unknown;
  created_at: string;
  updated_at: string;
}

function normalizeDebtType(val: string): DebtType {
  return (debtTypeValues as readonly string[]).includes(val)
    ? (val as DebtType)
    : 'loan';
}

function normalizeDirection(val: string): DebtDirection {
  return (debtDirectionValues as readonly string[]).includes(val)
    ? (val as DebtDirection)
    : 'payable';
}

function normalizeDebtStatus(val: string): DebtStatus {
  return (debtStatusValues as readonly string[]).includes(val)
    ? (val as DebtStatus)
    : 'active';
}

function normalizeFlowType(val: string): FlowType {
  return (flowTypeValues as readonly string[]).includes(val)
    ? (val as FlowType)
    : 'expense';
}

function normalizeCategory(val: string): TransactionCategory {
  return (allTransactionCategoryValues as readonly string[]).includes(val)
    ? (val as TransactionCategory)
    : 'other_expense';
}

function mapSupabaseDebt(row: SupabaseDebtRow): FinanceDebtDTO {
  const parsedMeta = debtMetadataSchema.safeParse(row.metadata ?? {});
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    name: row.name,
    debtType: normalizeDebtType(row.debt_type),
    direction: normalizeDirection(row.direction),
    principalAmount: Number(row.principal_amount),
    remainingAmount: Number(row.remaining_amount),
    interestRate: Number(row.interest_rate),
    dueDate: row.due_date,
    status: normalizeDebtStatus(row.status),
    metadata: parsedMeta.success ? parsedMeta.data : {},
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapSupabaseTransaction(
  row: SupabaseTransactionRow,
): FinanceTransactionDTO {
  const parsedMeta = transactionMetadataSchema.safeParse(row.metadata ?? {});
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    debtId: row.debt_id,
    title: row.title,
    flowType: normalizeFlowType(row.flow_type),
    category: normalizeCategory(row.category),
    amount: Number(row.amount),
    transactionDate: row.transaction_date,
    periodKey: row.period_key,
    metadata: parsedMeta.success ? parsedMeta.data : {},
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function buildCategoryBreakdown(
  txs: FinanceTransactionDTO[],
  flowType: FlowType,
  totalForFlow: number,
): CategoryBreakdownItem[] {
  const totals = new Map<TransactionCategory, number>();
  for (const tx of txs) {
    if (tx.flowType !== flowType) {
      continue;
    }
    totals.set(tx.category, (totals.get(tx.category) ?? 0) + tx.amount);
  }

  return Array.from(totals.entries())
    .map(([category, amount]) => ({
      category,
      flowType,
      amount,
      percentage:
        totalForFlow > 0 ? Math.round((amount / totalForFlow) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);
}

function computeFinanceAnalytics(
  periodTransactions: FinanceTransactionDTO[],
  debts: FinanceDebtDTO[],
): FinanceAnalytics {
  let totalIncome = 0;
  let totalExpense = 0;
  let debtRepaymentTotal = 0;

  for (const tx of periodTransactions) {
    if (tx.flowType === 'income') {
      totalIncome += tx.amount;
    } else {
      totalExpense += tx.amount;
      if (
        tx.category === 'debt_repayment' ||
        tx.category === 'credit_payment' ||
        tx.category === 'paylater_payment' ||
        tx.category === 'friend_repayment'
      ) {
        debtRepaymentTotal += tx.amount;
      }
    }
  }

  const netCashflow = totalIncome - totalExpense;
  const savingsRatePct =
    totalIncome > 0
      ? Math.round((netCashflow / totalIncome) * 1000) / 10
      : null;
  const debtToIncomePct =
    totalIncome > 0
      ? Math.round((debtRepaymentTotal / totalIncome) * 1000) / 10
      : null;

  let totalLoanPayable = 0;
  let totalCreditPayable = 0;
  let totalCreditLimit = 0;
  let totalPaylaterPayable = 0;
  let totalFriendPayable = 0;
  let totalFriendReceivable = 0;

  const dueAlerts: DebtAlertItem[] = [];
  const todayMs = new Date().setHours(0, 0, 0, 0);

  for (const debt of debts) {
    if (debt.debtType === 'credit_card' && debt.metadata.creditLimit) {
      totalCreditLimit += debt.metadata.creditLimit;
    }

    if (debt.status === 'paid_off' || debt.remainingAmount <= 0) {
      continue;
    }

    if (debt.debtType === 'loan') {
      totalLoanPayable += debt.remainingAmount;
    } else if (debt.debtType === 'credit_card') {
      totalCreditPayable += debt.remainingAmount;
    } else if (debt.debtType === 'paylater') {
      totalPaylaterPayable += debt.remainingAmount;
    } else if (debt.debtType === 'friend_loan') {
      if (debt.direction === 'payable') {
        totalFriendPayable += debt.remainingAmount;
      } else {
        totalFriendReceivable += debt.remainingAmount;
      }
    }

    if (debt.dueDate) {
      const dueMs = new Date(debt.dueDate).setHours(0, 0, 0, 0);
      const daysUntilDue = Math.round((dueMs - todayMs) / (1000 * 60 * 60 * 24));
      if (daysUntilDue <= 7) {
        dueAlerts.push({
          id: debt.id,
          name: debt.name,
          debtType: debt.debtType,
          direction: debt.direction,
          remainingAmount: debt.remainingAmount,
          dueDate: debt.dueDate,
          daysUntilDue,
        });
      }
    }
  }

  dueAlerts.sort((a, b) => a.daysUntilDue - b.daysUntilDue);

  const totalPayable =
    totalLoanPayable +
    totalCreditPayable +
    totalPaylaterPayable +
    totalFriendPayable;

  return {
    totalIncome,
    totalExpense,
    netCashflow,
    savingsRatePct,
    debtRepaymentTotal,
    debtToIncomePct,
    incomeBreakdown: buildCategoryBreakdown(
      periodTransactions,
      'income',
      totalIncome,
    ),
    expenseBreakdown: buildCategoryBreakdown(
      periodTransactions,
      'expense',
      totalExpense,
    ),
    totalLoanPayable,
    totalCreditPayable,
    totalCreditLimit,
    creditUtilizationPct:
      totalCreditLimit > 0
        ? Math.round((totalCreditPayable / totalCreditLimit) * 1000) / 10
        : null,
    totalPaylaterPayable,
    totalFriendPayable,
    totalFriendReceivable,
    totalPayable,
    netDebtPosition: totalPayable - totalFriendReceivable,
    dueAlerts,
  };
}

function applyTxFilters(
  txs: FinanceTransactionDTO[],
  flowType: FlowType | 'all',
  category: TransactionCategory | 'all',
): FinanceTransactionDTO[] {
  return txs.filter((tx) => {
    if (flowType !== 'all' && tx.flowType !== flowType) {
      return false;
    }
    if (category !== 'all' && tx.category !== category) {
      return false;
    }
    return true;
  });
}

async function getOverviewViaSupabase(
  userId: string,
  params: z.infer<typeof filterSchema>,
): Promise<FinanceOverviewResult> {
  const supabase = await createSupabaseServerClient();

  const [txRes, debtRes] = await Promise.all([
    supabase
      .from('finance_transactions')
      .select(
        'id, workspace_id, debt_id, title, flow_type, category, amount, transaction_date, period_key, metadata, created_at, updated_at',
      )
      .eq('user_id', userId)
      .eq('workspace_id', params.workspaceId)
      .eq('period_key', params.periodKey)
      .order('transaction_date', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('finance_debts')
      .select(
        'id, workspace_id, name, debt_type, direction, principal_amount, remaining_amount, interest_rate, due_date, status, metadata, created_at, updated_at',
      )
      .eq('user_id', userId)
      .eq('workspace_id', params.workspaceId)
      .order('created_at', { ascending: false }),
  ]);

  const periodTransactions = (
    (txRes.data ?? []) as SupabaseTransactionRow[]
  ).map(mapSupabaseTransaction);
  const debts = ((debtRes.data ?? []) as SupabaseDebtRow[]).map(mapSupabaseDebt);

  const analytics = computeFinanceAnalytics(periodTransactions, debts);
  const filtered = applyTxFilters(
    periodTransactions,
    params.flowType,
    params.category,
  );
  const offset = (params.page - 1) * params.limit;

  return {
    transactions: filtered.slice(offset, offset + params.limit),
    totalTransactions: filtered.length,
    page: params.page,
    limit: params.limit,
    debts,
    analytics,
  };
}

export async function getFinanceOverviewAction(
  input: FinanceFilterParams,
): Promise<ActionResult<FinanceOverviewResult>> {
  const parsed = filterSchema.safeParse(input);
  if (!parsed.success) {
    return actionError('Tham số lọc tài chính không hợp lệ.');
  }

  try {
    const user = await getRequiredSessionUser();
    const params = parsed.data;

    if (!isDrizzleConfigured()) {
      return actionSuccess(await getOverviewViaSupabase(user.id, params));
    }

    try {
      const db = getDb();
      const txScope = and(
        scopeByOwner(financeTransactions, user.id, params.workspaceId),
        eq(financeTransactions.periodKey, params.periodKey),
      ) as SQL;

      const [rawTxs, rawDebts] = await Promise.all([
        db
          .select({
            id: financeTransactions.id,
            workspaceId: financeTransactions.workspaceId,
            debtId: financeTransactions.debtId,
            title: financeTransactions.title,
            flowType: financeTransactions.flowType,
            category: financeTransactions.category,
            amount: financeTransactions.amount,
            transactionDate: financeTransactions.transactionDate,
            periodKey: financeTransactions.periodKey,
            metadata: financeTransactions.metadata,
            createdAt: financeTransactions.createdAt,
            updatedAt: financeTransactions.updatedAt,
          })
          .from(financeTransactions)
          .where(txScope)
          .orderBy(
            desc(financeTransactions.transactionDate),
            desc(financeTransactions.createdAt),
          ),
        db
          .select({
            id: financeDebts.id,
            workspaceId: financeDebts.workspaceId,
            name: financeDebts.name,
            debtType: financeDebts.debtType,
            direction: financeDebts.direction,
            principalAmount: financeDebts.principalAmount,
            remainingAmount: financeDebts.remainingAmount,
            interestRate: financeDebts.interestRate,
            dueDate: financeDebts.dueDate,
            status: financeDebts.status,
            metadata: financeDebts.metadata,
            createdAt: financeDebts.createdAt,
            updatedAt: financeDebts.updatedAt,
          })
          .from(financeDebts)
          .where(scopeByOwner(financeDebts, user.id, params.workspaceId))
          .orderBy(desc(financeDebts.createdAt)),
      ]);

      const periodTransactions: FinanceTransactionDTO[] = rawTxs.map((r) => ({
        id: r.id,
        workspaceId: r.workspaceId,
        debtId: r.debtId,
        title: r.title,
        flowType: normalizeFlowType(r.flowType),
        category: normalizeCategory(r.category),
        amount: r.amount,
        transactionDate: r.transactionDate,
        periodKey: r.periodKey,
        metadata: r.metadata,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      }));

      const debts: FinanceDebtDTO[] = rawDebts.map((d) => ({
        id: d.id,
        workspaceId: d.workspaceId,
        name: d.name,
        debtType: normalizeDebtType(d.debtType),
        direction: normalizeDirection(d.direction),
        principalAmount: d.principalAmount,
        remainingAmount: d.remainingAmount,
        interestRate: Number(d.interestRate),
        dueDate: d.dueDate,
        status: normalizeDebtStatus(d.status),
        metadata: d.metadata,
        createdAt: d.createdAt.toISOString(),
        updatedAt: d.updatedAt.toISOString(),
      }));

      const analytics = computeFinanceAnalytics(periodTransactions, debts);
      const filtered = applyTxFilters(
        periodTransactions,
        params.flowType,
        params.category,
      );
      const offset = (params.page - 1) * params.limit;

      return actionSuccess({
        transactions: filtered.slice(offset, offset + params.limit),
        totalTransactions: filtered.length,
        page: params.page,
        limit: params.limit,
        debts,
        analytics,
      });
    } catch {
      return actionSuccess(await getOverviewViaSupabase(user.id, params));
    }
  } catch {
    return actionError('Không thể tải dữ liệu tài chính.');
  }
}

async function logFinanceActivity(
  userId: string,
  workspaceId: string,
  entityType: string,
  entityId: string,
  action: string,
  title: string,
): Promise<void> {
  if (isDrizzleConfigured()) {
    try {
      const db = getDb();
      await db.insert(activityLogs).values({
        userId,
        workspaceId,
        entityType,
        entityId,
        action,
        payload: { title, summary: `Tài chính · ${action}` },
      });
      return;
    } catch {
      // Fallback below
    }
  }
  const supabase = await createSupabaseServerClient();
  await supabase.from('activity_logs').insert({
    user_id: userId,
    workspace_id: workspaceId,
    entity_type: entityType,
    entity_id: entityId,
    action,
    payload: { title, summary: `Tài chính · ${action}` },
  });
}

async function applyDebtPayment(
  userId: string,
  workspaceId: string,
  debtId: string,
  paidAmount: number,
): Promise<void> {
  if (isDrizzleConfigured()) {
    try {
      const db = getDb();
      const [existing] = await db
        .select({
          debtType: financeDebts.debtType,
          remainingAmount: financeDebts.remainingAmount,
          metadata: financeDebts.metadata,
        })
        .from(financeDebts)
        .where(
          and(
            eq(financeDebts.id, debtId),
            scopeByOwner(financeDebts, userId, workspaceId),
          ),
        )
        .limit(1);

      if (existing) {
        const nextRemaining = Math.max(0, existing.remainingAmount - paidAmount);
        const nextMeta = { ...existing.metadata };
        if (existing.debtType === 'loan') {
          const currentPaid = nextMeta.paidInstallments ?? 0;
          const total = nextMeta.totalInstallments;
          nextMeta.paidInstallments =
            total && total > 0
              ? Math.min(total, currentPaid + 1)
              : currentPaid + 1;
        }
        await db
          .update(financeDebts)
          .set({
            remainingAmount: nextRemaining,
            status: nextRemaining === 0 ? 'paid_off' : 'active',
            metadata: nextMeta,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(financeDebts.id, debtId),
              scopeByOwner(financeDebts, userId, workspaceId),
            ),
          );
        return;
      }
    } catch {
      // Fallback below
    }
  }

  const supabase = await createSupabaseServerClient();
  const { data: existing } = await supabase
    .from('finance_debts')
    .select('debt_type, remaining_amount, metadata')
    .eq('id', debtId)
    .eq('user_id', userId)
    .eq('workspace_id', workspaceId)
    .maybeSingle();

  if (existing) {
    const nextRemaining = Math.max(
      0,
      Number(existing.remaining_amount) - paidAmount,
    );
    const parsedMeta = debtMetadataSchema.safeParse(existing.metadata ?? {});
    const nextMeta = parsedMeta.success ? { ...parsedMeta.data } : {};
    if (existing.debt_type === 'loan') {
      const currentPaid = nextMeta.paidInstallments ?? 0;
      const total = nextMeta.totalInstallments;
      nextMeta.paidInstallments =
        total && total > 0
          ? Math.min(total, currentPaid + 1)
          : currentPaid + 1;
    }
    await supabase
      .from('finance_debts')
      .update({
        remaining_amount: nextRemaining,
        status: nextRemaining === 0 ? 'paid_off' : 'active',
        metadata: nextMeta,
        updated_at: new Date().toISOString(),
      })
      .eq('id', debtId)
      .eq('user_id', userId)
      .eq('workspace_id', workspaceId);
  }
}

export async function upsertDebtAction(
  input: DebtInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = debtInputSchema.safeParse(input);
  if (!parsed.success) {
    return actionError(
      'Dữ liệu khoản nợ/tín dụng không hợp lệ.',
      parsed.error.flatten().fieldErrors,
    );
  }

  try {
    const user = await getRequiredSessionUser();
    const data = parsed.data;
    const direction: DebtDirection =
      data.debtType === 'friend_loan' ? data.direction : 'payable';
    const status: DebtStatus =
      data.remainingAmount === 0 ? 'paid_off' : data.status;

    const metadata = debtMetadataSchema.parse({
      counterparty: data.counterparty || undefined,
      borrowerName:
        data.debtType === 'loan' && data.borrowerName
          ? data.borrowerName
          : undefined,
      loanStartDate:
        data.debtType === 'loan' && data.loanStartDate
          ? data.loanStartDate
          : undefined,
      totalInstallments:
        data.debtType === 'loan' && data.totalInstallments > 0
          ? data.totalInstallments
          : undefined,
      paidInstallments:
        data.debtType === 'loan' ? data.paidInstallments : undefined,
      installmentDueDay:
        data.debtType === 'loan' && data.installmentDueDay > 0
          ? data.installmentDueDay
          : undefined,
      earlySettlementFeePct:
        data.debtType === 'loan' ? data.earlySettlementFeePct : undefined,
      creditLimit:
        (data.debtType === 'credit_card' || data.debtType === 'paylater') &&
        data.creditLimit > 0
          ? data.creditLimit
          : undefined,
      statementDay:
        (data.debtType === 'credit_card' || data.debtType === 'paylater') &&
        data.statementDay > 0
          ? data.statementDay
          : undefined,
      dueDay:
        (data.debtType === 'credit_card' || data.debtType === 'paylater') &&
        data.dueDay > 0
          ? data.dueDay
          : undefined,
      monthlyInstallment:
        data.debtType === 'loan' && data.monthlyInstallment > 0
          ? data.monthlyInstallment
          : undefined,
      notes: data.notes || undefined,
    });

    const dueDate = data.dueDate || null;
    let savedId: string | undefined;

    if (isDrizzleConfigured()) {
      try {
        const db = getDb();
        if (data.id) {
          const [updated] = await db
            .update(financeDebts)
            .set({
              name: data.name,
              debtType: data.debtType,
              direction,
              principalAmount: data.principalAmount,
              remainingAmount: data.remainingAmount,
              interestRate: String(data.interestRate),
              dueDate,
              status,
              metadata,
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(financeDebts.id, data.id),
                scopeByOwner(financeDebts, user.id, data.workspaceId),
              ),
            )
            .returning({ id: financeDebts.id });
          savedId = updated?.id;
        } else {
          const [inserted] = await db
            .insert(financeDebts)
            .values({
              userId: user.id,
              workspaceId: data.workspaceId,
              name: data.name,
              debtType: data.debtType,
              direction,
              principalAmount: data.principalAmount,
              remainingAmount: data.remainingAmount,
              interestRate: String(data.interestRate),
              dueDate,
              status,
              metadata,
            })
            .returning({ id: financeDebts.id });
          savedId = inserted?.id;
        }
      } catch {
        savedId = undefined;
      }
    }

    if (!savedId) {
      const supabase = await createSupabaseServerClient();
      const payload = {
        user_id: user.id,
        workspace_id: data.workspaceId,
        name: data.name,
        debt_type: data.debtType,
        direction,
        principal_amount: data.principalAmount,
        remaining_amount: data.remainingAmount,
        interest_rate: data.interestRate,
        due_date: dueDate,
        status,
        metadata,
        updated_at: new Date().toISOString(),
      };

      if (data.id) {
        const { data: updated } = await supabase
          .from('finance_debts')
          .update(payload)
          .eq('id', data.id)
          .eq('user_id', user.id)
          .eq('workspace_id', data.workspaceId)
          .select('id')
          .single();
        savedId = updated?.id as string | undefined;
      } else {
        const { data: inserted } = await supabase
          .from('finance_debts')
          .insert(payload)
          .select('id')
          .single();
        savedId = inserted?.id as string | undefined;
      }
    }

    if (!savedId) {
      return actionError('Không thể lưu khoản nợ/tín dụng.');
    }

    await logFinanceActivity(
      user.id,
      data.workspaceId,
      'finance_debt',
      savedId,
      data.id ? 'updated' : 'created',
      data.name,
    );

    revalidatePath('/finance');
    revalidatePath('/');
    return actionSuccess({ id: savedId });
  } catch {
    return actionError('Đã xảy ra lỗi khi lưu khoản nợ/tín dụng.');
  }
}

export async function deleteDebtAction(input: {
  id: string;
  workspaceId: string;
}): Promise<ActionResult<{ id: string }>> {
  const parsed = deleteSchema.safeParse(input);
  if (!parsed.success) {
    return actionError('Dữ liệu xóa không hợp lệ.');
  }

  try {
    const user = await getRequiredSessionUser();
    let deleted = false;

    if (isDrizzleConfigured()) {
      try {
        const db = getDb();
        const [row] = await db
          .delete(financeDebts)
          .where(
            and(
              eq(financeDebts.id, parsed.data.id),
              scopeByOwner(financeDebts, user.id, parsed.data.workspaceId),
            ),
          )
          .returning({ id: financeDebts.id });
        deleted = Boolean(row?.id);
      } catch {
        deleted = false;
      }
    }

    if (!deleted) {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase
        .from('finance_debts')
        .delete()
        .eq('id', parsed.data.id)
        .eq('user_id', user.id)
        .eq('workspace_id', parsed.data.workspaceId);
      deleted = !error;
    }

    if (!deleted) {
      return actionError('Không thể xóa khoản nợ/tín dụng.');
    }

    revalidatePath('/finance');
    revalidatePath('/');
    return actionSuccess({ id: parsed.data.id });
  } catch {
    return actionError('Đã xảy ra lỗi khi xóa khoản nợ/tín dụng.');
  }
}

export async function upsertTransactionAction(
  input: TransactionInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = transactionInputSchema.safeParse(input);
  if (!parsed.success) {
    return actionError(
      'Dữ liệu giao dịch không hợp lệ.',
      parsed.error.flatten().fieldErrors,
    );
  }

  try {
    const user = await getRequiredSessionUser();
    const data = parsed.data;
    const periodKey = data.transactionDate.slice(0, 7);
    const debtId = data.debtId && data.debtId.length > 0 ? data.debtId : null;
    const metadata = transactionMetadataSchema.parse({
      paymentMethod: data.paymentMethod,
      referenceNote: data.referenceNote || undefined,
    });

    let savedId: string | undefined;

    if (isDrizzleConfigured()) {
      try {
        const db = getDb();
        if (data.id) {
          const [updated] = await db
            .update(financeTransactions)
            .set({
              debtId,
              title: data.title,
              flowType: data.flowType,
              category: data.category,
              amount: data.amount,
              transactionDate: data.transactionDate,
              periodKey,
              metadata,
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(financeTransactions.id, data.id),
                scopeByOwner(financeTransactions, user.id, data.workspaceId),
              ),
            )
            .returning({ id: financeTransactions.id });
          savedId = updated?.id;
        } else {
          const [inserted] = await db
            .insert(financeTransactions)
            .values({
              userId: user.id,
              workspaceId: data.workspaceId,
              debtId,
              title: data.title,
              flowType: data.flowType,
              category: data.category,
              amount: data.amount,
              transactionDate: data.transactionDate,
              periodKey,
              metadata,
            })
            .returning({ id: financeTransactions.id });
          savedId = inserted?.id;
        }
      } catch {
        savedId = undefined;
      }
    }

    if (!savedId) {
      const supabase = await createSupabaseServerClient();
      const payload = {
        user_id: user.id,
        workspace_id: data.workspaceId,
        debt_id: debtId,
        title: data.title,
        flow_type: data.flowType,
        category: data.category,
        amount: data.amount,
        transaction_date: data.transactionDate,
        period_key: periodKey,
        metadata,
        updated_at: new Date().toISOString(),
      };

      if (data.id) {
        const { data: updated } = await supabase
          .from('finance_transactions')
          .update(payload)
          .eq('id', data.id)
          .eq('user_id', user.id)
          .eq('workspace_id', data.workspaceId)
          .select('id')
          .single();
        savedId = updated?.id as string | undefined;
      } else {
        const { data: inserted } = await supabase
          .from('finance_transactions')
          .insert(payload)
          .select('id')
          .single();
        savedId = inserted?.id as string | undefined;
      }
    }

    if (!savedId) {
      return actionError('Không thể lưu giao dịch.');
    }

    if (!data.id && debtId && TRANSACTION_CATEGORY_META[data.category].isDebtRelated) {
      await applyDebtPayment(user.id, data.workspaceId, debtId, data.amount);
    }

    await logFinanceActivity(
      user.id,
      data.workspaceId,
      'finance_transaction',
      savedId,
      data.id ? 'updated' : 'created',
      data.title,
    );

    revalidatePath('/finance');
    revalidatePath('/');
    return actionSuccess({ id: savedId });
  } catch {
    return actionError('Đã xảy ra lỗi khi lưu giao dịch.');
  }
}

export async function deleteTransactionAction(input: {
  id: string;
  workspaceId: string;
}): Promise<ActionResult<{ id: string }>> {
  const parsed = deleteSchema.safeParse(input);
  if (!parsed.success) {
    return actionError('Dữ liệu xóa không hợp lệ.');
  }

  try {
    const user = await getRequiredSessionUser();
    let deleted = false;

    if (isDrizzleConfigured()) {
      try {
        const db = getDb();
        const [row] = await db
          .delete(financeTransactions)
          .where(
            and(
              eq(financeTransactions.id, parsed.data.id),
              scopeByOwner(financeTransactions, user.id, parsed.data.workspaceId),
            ),
          )
          .returning({ id: financeTransactions.id });
        deleted = Boolean(row?.id);
      } catch {
        deleted = false;
      }
    }

    if (!deleted) {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase
        .from('finance_transactions')
        .delete()
        .eq('id', parsed.data.id)
        .eq('user_id', user.id)
        .eq('workspace_id', parsed.data.workspaceId);
      deleted = !error;
    }

    if (!deleted) {
      return actionError('Không thể xóa giao dịch.');
    }

    revalidatePath('/finance');
    revalidatePath('/');
    return actionSuccess({ id: parsed.data.id });
  } catch {
    return actionError('Đã xảy ra lỗi khi xóa giao dịch.');
  }
}
