import {
  bigint,
  date,
  index,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { z } from 'zod';
import { workspaceIdOrAllSchema } from '@/core/auth/workspace-constants';
import { users, workspaces } from '@/core/db/schema/core';

export const debtTypeValues = [
  'loan',
  'friend_loan',
  'credit_card',
  'paylater',
] as const;
export const debtDirectionValues = ['payable', 'receivable'] as const;
export const debtStatusValues = ['active', 'paid_off', 'overdue'] as const;

export const flowTypeValues = ['income', 'expense'] as const;
export const paymentMethodValues = [
  'bank_transfer',
  'cash',
  'credit_card',
  'e_wallet',
] as const;

export const incomeCategoryValues = [
  'salary',
  'freelance',
  'investment',
  'debt_collection',
  'loan_disbursement',
  'other_income',
] as const;

export const expenseCategoryValues = [
  'living',
  'debt_repayment',
  'credit_payment',
  'paylater_payment',
  'friend_repayment',
  'lending',
  'business',
  'other_expense',
] as const;

export const allTransactionCategoryValues = [
  ...incomeCategoryValues,
  ...expenseCategoryValues,
] as const;

export const debtMetadataSchema = z.object({
  counterparty: z.string().trim().max(100).optional(),
  borrowerName: z.string().trim().max(100).optional(),
  loanStartDate: z.string().trim().optional(),
  totalInstallments: z.number().int().min(0).max(600).optional(),
  paidInstallments: z.number().int().min(0).max(600).optional(),
  installmentDueDay: z.number().int().min(1).max(31).optional(),
  earlySettlementFeePct: z.number().min(0).max(50).optional(),
  creditLimit: z.number().int().min(0).optional(),
  statementDay: z.number().int().min(1).max(31).optional(),
  dueDay: z.number().int().min(1).max(31).optional(),
  monthlyInstallment: z.number().int().min(0).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export type DebtMetadata = z.infer<typeof debtMetadataSchema>;

export const transactionMetadataSchema = z.object({
  paymentMethod: z.enum(paymentMethodValues).optional(),
  referenceNote: z.string().trim().max(500).optional(),
});

export type TransactionMetadata = z.infer<typeof transactionMetadataSchema>;

export const financeDebts = pgTable(
  'finance_debts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    debtType: text('debt_type').notNull(),
    direction: text('direction').default('payable').notNull(),
    principalAmount: bigint('principal_amount', { mode: 'number' })
      .default(0)
      .notNull(),
    remainingAmount: bigint('remaining_amount', { mode: 'number' })
      .default(0)
      .notNull(),
    interestRate: numeric('interest_rate', { precision: 5, scale: 2 })
      .default('0')
      .notNull(),
    dueDate: date('due_date'),
    status: text('status').default('active').notNull(),
    metadata: jsonb('metadata').$type<DebtMetadata>().default({}).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('finance_debts_workspace_type_idx').on(
      table.workspaceId,
      table.debtType,
      table.status,
    ),
    index('finance_debts_user_workspace_idx').on(table.userId, table.workspaceId),
  ],
);

export const financeTransactions = pgTable(
  'finance_transactions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    debtId: uuid('debt_id').references(() => financeDebts.id, {
      onDelete: 'set null',
    }),
    title: text('title').notNull(),
    flowType: text('flow_type').notNull(),
    category: text('category').notNull(),
    amount: bigint('amount', { mode: 'number' }).notNull(),
    transactionDate: date('transaction_date').notNull(),
    periodKey: text('period_key').notNull(),
    metadata: jsonb('metadata')
      .$type<TransactionMetadata>()
      .default({})
      .notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('finance_tx_workspace_period_idx').on(
      table.workspaceId,
      table.periodKey,
      table.flowType,
    ),
    index('finance_tx_user_workspace_idx').on(table.userId, table.workspaceId),
  ],
);

export const debtInputSchema = z.object({
  id: z.string().uuid().optional(),
  workspaceId: workspaceIdOrAllSchema,
  name: z
    .string()
    .trim()
    .min(2, 'Tên khoản nợ/tín dụng tối thiểu 2 ký tự')
    .max(120, 'Tên tối đa 120 ký tự'),
  debtType: z.enum(debtTypeValues),
  direction: z.enum(debtDirectionValues),
  principalAmount: z.number().int().min(0, 'Số tiền gốc không được âm'),
  remainingAmount: z.number().int().min(0, 'Số tiền còn lại không được âm'),
  interestRate: z.number().min(0, 'Lãi suất không âm').max(200),
  dueDate: z.string().trim(),
  status: z.enum(debtStatusValues),
  counterparty: z.string().trim().max(100),
  borrowerName: z.string().trim().max(100),
  loanStartDate: z.string().trim(),
  totalInstallments: z.number().int().min(0).max(600),
  paidInstallments: z.number().int().min(0).max(600),
  installmentDueDay: z.number().int().min(0).max(31),
  earlySettlementFeePct: z.number().min(0).max(50),
  creditLimit: z.number().int().min(0),
  statementDay: z.number().int().min(0).max(31),
  dueDay: z.number().int().min(0).max(31),
  monthlyInstallment: z.number().int().min(0),
  notes: z.string().trim().max(1000),
});

export const transactionInputSchema = z.object({
  id: z.string().uuid().optional(),
  workspaceId: workspaceIdOrAllSchema,
  debtId: z.string().trim(),
  title: z
    .string()
    .trim()
    .min(2, 'Mô tả giao dịch tối thiểu 2 ký tự')
    .max(180, 'Mô tả tối đa 180 ký tự'),
  flowType: z.enum(flowTypeValues),
  category: z.enum(allTransactionCategoryValues),
  amount: z.number().int().min(1, 'Số tiền phải lớn hơn 0'),
  transactionDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày giao dịch không hợp lệ'),
  paymentMethod: z.enum(paymentMethodValues),
  referenceNote: z.string().trim().max(500),
});

export type DebtInput = z.infer<typeof debtInputSchema>;
export type TransactionInput = z.infer<typeof transactionInputSchema>;
