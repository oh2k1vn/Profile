import type {
  allTransactionCategoryValues,
  debtDirectionValues,
  DebtMetadata,
  debtStatusValues,
  debtTypeValues,
  flowTypeValues,
  paymentMethodValues,
  TransactionMetadata,
} from './schemas/finance-schema';

export type DebtType = (typeof debtTypeValues)[number];
export type DebtDirection = (typeof debtDirectionValues)[number];
export type DebtStatus = (typeof debtStatusValues)[number];
export type FlowType = (typeof flowTypeValues)[number];
export type PaymentMethod = (typeof paymentMethodValues)[number];
export type TransactionCategory = (typeof allTransactionCategoryValues)[number];

export interface FinanceDebtDTO {
  id: string;
  workspaceId: string;
  name: string;
  debtType: DebtType;
  direction: DebtDirection;
  principalAmount: number;
  remainingAmount: number;
  interestRate: number;
  dueDate: string | null;
  status: DebtStatus;
  metadata: DebtMetadata;
  createdAt: string;
  updatedAt: string;
}

export interface FinanceTransactionDTO {
  id: string;
  workspaceId: string;
  debtId: string | null;
  title: string;
  flowType: FlowType;
  category: TransactionCategory;
  amount: number;
  transactionDate: string;
  periodKey: string;
  metadata: TransactionMetadata;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryBreakdownItem {
  category: TransactionCategory;
  flowType: FlowType;
  amount: number;
  percentage: number;
}

export interface DebtAlertItem {
  id: string;
  name: string;
  debtType: DebtType;
  direction: DebtDirection;
  remainingAmount: number;
  dueDate: string;
  daysUntilDue: number;
}

export interface FinanceAnalytics {
  totalIncome: number;
  totalExpense: number;
  netCashflow: number;
  savingsRatePct: number | null;
  debtRepaymentTotal: number;
  debtToIncomePct: number | null;
  incomeBreakdown: CategoryBreakdownItem[];
  expenseBreakdown: CategoryBreakdownItem[];
  totalLoanPayable: number;
  totalCreditPayable: number;
  totalCreditLimit: number;
  creditUtilizationPct: number | null;
  totalPaylaterPayable: number;
  totalFriendPayable: number;
  totalFriendReceivable: number;
  totalPayable: number;
  netDebtPosition: number;
  dueAlerts: DebtAlertItem[];
}

export interface FinanceOverviewResult {
  transactions: FinanceTransactionDTO[];
  totalTransactions: number;
  page: number;
  limit: number;
  debts: FinanceDebtDTO[];
  analytics: FinanceAnalytics;
}

export interface FinanceFilterParams {
  workspaceId: string;
  periodKey: string;
  flowType?: FlowType | 'all';
  category?: TransactionCategory | 'all';
  page?: number;
  limit?: number;
}
