import type {
  DebtDirection,
  DebtStatus,
  DebtType,
  FlowType,
  PaymentMethod,
  TransactionCategory,
} from './types';

export const DEBT_TYPE_META: Record<
  DebtType,
  { label: string; shortLabel: string; description: string }
> = {
  loan: {
    label: 'Vay tín chấp',
    shortLabel: 'Vay tín chấp',
    description: 'Vay tín chấp ngân hàng, công ty tài chính theo kỳ',
  },
  friend_loan: {
    label: 'Vay ngoài',
    shortLabel: 'Vay ngoài',
    description: 'Khoản mượn ngoài, bạn bè hoặc cho mượn',
  },
  credit_card: {
    label: 'Tín dụng',
    shortLabel: 'Tín dụng',
    description: 'Thẻ tín dụng, hạn mức & ngày sao kê',
  },
  paylater: {
    label: 'Ví trả sau',
    shortLabel: 'Ví trả sau',
    description: 'MoMo Ví trả sau, SPayLater, Kredivo...',
  },
};

export const DEBT_DIRECTION_META: Record<
  DebtDirection,
  { label: string; badgeClass: string }
> = {
  payable: {
    label: 'Phải trả',
    badgeClass: 'border-destructive/40 bg-destructive/10 text-destructive',
  },
  receivable: {
    label: 'Cần thu hồi',
    badgeClass: 'border-border bg-secondary text-secondary-foreground',
  },
};

export const DEBT_STATUS_META: Record<
  DebtStatus,
  { label: string; badgeClass: string }
> = {
  active: {
    label: 'Đang theo dõi',
    badgeClass: 'border-ring/50 bg-accent text-accent-foreground',
  },
  paid_off: {
    label: 'Đã tất toán',
    badgeClass: 'border-primary/40 bg-primary text-primary-foreground',
  },
  overdue: {
    label: 'Quá hạn',
    badgeClass: 'border-destructive/40 bg-destructive/10 text-destructive',
  },
};

export const FLOW_TYPE_META: Record<
  FlowType,
  { label: string; badgeClass: string }
> = {
  income: {
    label: 'Nguồn tiền vào',
    badgeClass: 'border-primary/40 bg-primary text-primary-foreground',
  },
  expense: {
    label: 'Nguồn tiền ra',
    badgeClass: 'border-destructive/40 bg-destructive/10 text-destructive',
  },
};

export const TRANSACTION_CATEGORY_META: Record<
  TransactionCategory,
  { label: string; flowType: FlowType; isDebtRelated: boolean }
> = {
  salary: { label: 'Lương / Thưởng', flowType: 'income', isDebtRelated: false },
  freelance: { label: 'Dự án ngoài / Freelance', flowType: 'income', isDebtRelated: false },
  investment: { label: 'Đầu tư / Lãi', flowType: 'income', isDebtRelated: false },
  debt_collection: { label: 'Thu hồi nợ bạn bè', flowType: 'income', isDebtRelated: true },
  loan_disbursement: { label: 'Giải ngân khoản vay', flowType: 'income', isDebtRelated: false },
  other_income: { label: 'Thu nhập khác', flowType: 'income', isDebtRelated: false },
  living: { label: 'Sinh hoạt / Cá nhân', flowType: 'expense', isDebtRelated: false },
  debt_repayment: { label: 'Trả nợ vay tín chấp', flowType: 'expense', isDebtRelated: true },
  credit_payment: { label: 'Thanh toán tín dụng', flowType: 'expense', isDebtRelated: true },
  paylater_payment: { label: 'Thanh toán ví trả sau', flowType: 'expense', isDebtRelated: true },
  friend_repayment: { label: 'Trả nợ vay ngoài', flowType: 'expense', isDebtRelated: true },
  lending: { label: 'Cho bạn bè mượn', flowType: 'expense', isDebtRelated: false },
  business: { label: 'Chi phí công việc', flowType: 'expense', isDebtRelated: false },
  other_expense: { label: 'Chi tiêu khác', flowType: 'expense', isDebtRelated: false },
};

export const PAYMENT_METHOD_META: Record<PaymentMethod, string> = {
  bank_transfer: 'Chuyển khoản',
  cash: 'Tiền mặt',
  credit_card: 'Thẻ tín dụng',
  e_wallet: 'Ví điện tử',
};

export const FINANCE_PAGE_SIZE = 10;

export function getCurrentMonthKey(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatVnd(amount: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(amount)} ₫`;
}
