'use client';

import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/core/lib/utils';
import {
  getCurrentPeriodKey,
  parsePeriodKey,
  QUARTER_OPTIONS,
  shiftPeriodKey,
} from '../constants';

interface KpiPeriodPickerProps {
  value: string;
  onChange: (nextPeriodKey: string) => void;
}

export function KpiPeriodPicker({ value, onChange }: KpiPeriodPickerProps) {
  const { year, quarter } = parsePeriodKey(value);
  const currentPeriod = getCurrentPeriodKey();
  const isCurrent = value === currentPeriod;

  const currentYear = new Date().getFullYear();
  const yearOptions = [
    currentYear - 2,
    currentYear - 1,
    currentYear,
    currentYear + 1,
  ];
  if (!yearOptions.includes(year)) {
    yearOptions.push(year);
    yearOptions.sort((a, b) => a - b);
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-1.5">
      <button
        type="button"
        aria-label="Quý trước"
        onClick={() => onChange(shiftPeriodKey(value, -1))}
        className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>

      <div className="flex items-center gap-1.5 px-1">
        <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
        <select
          aria-label="Chọn năm"
          value={year}
          onChange={(e) => onChange(`${e.target.value}-Q${quarter}`)}
          className="rounded-md bg-transparent text-xs font-semibold text-foreground focus:outline-none"
        >
          {yearOptions.map((y) => (
            <option key={y} value={y} className="bg-card text-foreground">
              {y}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center gap-1" role="group" aria-label="Chọn quý">
        {QUARTER_OPTIONS.map((q) => {
          const active = q.quarter === quarter;
          return (
            <button
              key={q.code}
              type="button"
              onClick={() => onChange(`${year}-${q.code}`)}
              title={q.label}
              className={cn(
                'rounded-lg px-2.5 py-1 text-xs font-medium transition-colors',
                active
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground',
              )}
            >
              {q.code}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        aria-label="Quý sau"
        onClick={() => onChange(shiftPeriodKey(value, 1))}
        className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
      >
        <ChevronRight className="h-4 w-4" />
      </button>

      {!isCurrent && (
        <button
          type="button"
          onClick={() => onChange(currentPeriod)}
          className="rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-accent"
        >
          Quý này
        </button>
      )}
    </div>
  );
}
