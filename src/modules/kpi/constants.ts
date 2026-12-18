import type { KpiCategory, KpiStatus, PrtSize } from './types';

export const KPI_CATEGORY_META: Record<
  KpiCategory,
  { label: string; shortLabel: string }
> = {
  prt: { label: 'PRT', shortLabel: 'PRT' },
  support: { label: 'Support', shortLabel: 'Support' },
  bug: { label: 'Bug', shortLabel: 'Bug' },
  external_customer: {
    label: 'Dự án Customer ngoài',
    shortLabel: 'Customer ngoài',
  },
};

export const PRT_SIZE_META: Record<
  PrtSize,
  { label: string; description: string }
> = {
  small: { label: 'Small', description: 'PRT quy mô nhỏ' },
  medium: { label: 'Medium', description: 'PRT quy mô vừa' },
  large: { label: 'Large', description: 'PRT quy mô lớn' },
};

export const KPI_STATUS_META: Record<
  KpiStatus,
  { label: string; badgeClass: string }
> = {
  todo: {
    label: 'Chưa bắt đầu',
    badgeClass: 'border-border bg-muted text-muted-foreground',
  },
  in_dev: {
    label: 'Đang Dev',
    badgeClass: 'border-border bg-secondary text-secondary-foreground',
  },
  dev_done: {
    label: 'Xong Dev',
    badgeClass: 'border-ring/50 bg-accent text-accent-foreground',
  },
  fixing_bug: {
    label: 'Đang Fix Bug',
    badgeClass: 'border-destructive/40 bg-destructive/10 text-destructive',
  },
  done: {
    label: 'Hoàn thành',
    badgeClass: 'border-primary/40 bg-primary text-primary-foreground',
  },
};

export const QUARTER_OPTIONS = [
  { quarter: 1, code: 'Q1', label: 'Q1 (T1–T3)' },
  { quarter: 2, code: 'Q2', label: 'Q2 (T4–T6)' },
  { quarter: 3, code: 'Q3', label: 'Q3 (T7–T9)' },
  { quarter: 4, code: 'Q4', label: 'Q4 (T10–T12)' },
] as const;

export const KPI_DEFAULT_PAGE_SIZE = 10;

export function getCurrentPeriodKey(): string {
  const now = new Date();
  const year = now.getFullYear();
  const quarter = Math.floor(now.getMonth() / 3) + 1;
  return `${year}-Q${quarter}`;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parsePeriodKey(periodKey: string): {
  year: number;
  quarter: number;
} {
  const match = /^(\d{4})-Q([1-4])$/.exec(periodKey);
  if (!match) {
    const now = new Date();
    return {
      year: now.getFullYear(),
      quarter: Math.floor(now.getMonth() / 3) + 1,
    };
  }
  return {
    year: Number(match[1]),
    quarter: Number(match[2]),
  };
}

export function shiftPeriodKey(periodKey: string, deltaQuarters: number): string {
  const { year, quarter } = parsePeriodKey(periodKey);
  const totalQuarters = year * 4 + (quarter - 1) + deltaQuarters;
  const nextYear = Math.floor(totalQuarters / 4);
  const nextQuarter = (((totalQuarters % 4) + 4) % 4) + 1;
  return `${nextYear}-Q${nextQuarter}`;
}

export function formatPeriodLabel(periodKey: string): string {
  const { year, quarter } = parsePeriodKey(periodKey);
  const meta = QUARTER_OPTIONS.find((q) => q.quarter === quarter);
  return meta ? `Quý ${quarter} / ${year} (${meta.label.replace(/^Q\d\s*/, '')})` : periodKey;
}
