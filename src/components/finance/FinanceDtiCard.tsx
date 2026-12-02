import { useEffect, useState } from 'react';
import { Activity } from 'lucide-react';
import { formatVND } from '../../constants/finance';
import FormattedNumberInput from '../common/FormattedNumberInput';

const INCOME_STORAGE_KEY = 'finance_monthly_income_v1';

interface FinanceDtiCardProps {
  monthlyObligation: number;
  rolloverFees: number;
}

interface DtiLevelMeta {
  label: string;
  badgeClass: string;
  barClass: string;
}

function getDtiLevel(ratio: number): DtiLevelMeta {
  if (ratio <= 30) {
    return {
      label: 'An toàn',
      badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/35',
      barClass: 'bg-emerald-400',
    };
  }
  if (ratio <= 43) {
    return {
      label: 'Cân nhắc',
      badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-400/35',
      barClass: 'bg-amber-400',
    };
  }
  if (ratio <= 50) {
    return {
      label: 'Cảnh báo cao',
      badgeClass: 'bg-orange-500/20 text-orange-300 border-orange-400/35',
      barClass: 'bg-orange-400',
    };
  }
  return {
    label: 'Quá tải',
    badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-400/35',
    barClass: 'bg-rose-400',
  };
}

export default function FinanceDtiCard({
  monthlyObligation,
  rolloverFees,
}: FinanceDtiCardProps) {
  const [income, setIncome] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(INCOME_STORAGE_KEY);
      const parsed = saved ? Number(saved) : 0;
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch {
      return 0;
    }
  });

  useEffect(() => {
    try {
      if (income > 0) {
        localStorage.setItem(INCOME_STORAGE_KEY, String(income));
      } else {
        localStorage.removeItem(INCOME_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [income]);

  const hasIncome = income > 0;
  const dtiRatio = hasIncome ? (monthlyObligation / income) * 100 : 0;
  const roundedDti = Math.round(dtiRatio * 10) / 10;
  const remainingIncome = hasIncome ? income - monthlyObligation : 0;
  const level = getDtiLevel(dtiRatio);
  const barWidth = Math.min(100, Math.max(0, dtiRatio));

  return (
    <section className="liquid-glass rounded-3xl p-4 sm:p-5 space-y-3.5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center text-sky-400 shrink-0">
            <Activity className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-white">Tỷ lệ chi trả / Thu nhập (DTI)</h2>
            <p className="text-[11px] text-slate-400">Ngưỡng khuyến nghị ≤ 30% an toàn, ≤ 43% kiểm soát</p>
          </div>
        </div>

        {hasIncome && (
          <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 pl-10 sm:pl-0">
            <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${level.badgeClass}`}>
              {level.label}
            </span>
            <span className="text-lg sm:text-xl font-semibold text-white tabular-nums whitespace-nowrap">
              {roundedDti}%
            </span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
        <div className="space-y-1">
          <label htmlFor="monthly-income-input" className="text-[11px] text-slate-300 whitespace-nowrap">
            Thu nhập / tháng (VNĐ)
          </label>
          <FormattedNumberInput
            id="monthly-income-input"
            value={income}
            onChange={setIncome}
            placeholder="VD: 30.000.000"
            className="glass-input w-full rounded-2xl px-3.5 py-2 text-xs tabular-nums placeholder:text-slate-500"
          />
        </div>

        <div className="liquid-glass-pill rounded-2xl px-3.5 py-2 min-w-0">
          <p className="text-[10px] text-slate-400 whitespace-nowrap">Nghĩa vụ / kỳ</p>
          <p className="text-xs sm:text-sm font-semibold text-sky-300 whitespace-nowrap tabular-nums truncate">
            {formatVND(monthlyObligation)}
          </p>
        </div>

        <div className="liquid-glass-pill rounded-2xl px-3.5 py-2 min-w-0">
          <p className="text-[10px] text-slate-400 whitespace-nowrap">
            {hasIncome ? (remainingIncome >= 0 ? 'Còn lại sau chi trả' : 'Thâm hụt / tháng') : 'Nhập thu nhập để tính'}
          </p>
          <p
            className={`text-xs sm:text-sm font-semibold whitespace-nowrap tabular-nums truncate ${
              !hasIncome ? 'text-slate-400' : remainingIncome >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {hasIncome ? formatVND(remainingIncome) : '—'}
          </p>
        </div>
      </div>

      {hasIncome && (
        <div className="space-y-1.5">
          <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
            <div className={`h-full rounded-full transition-all duration-300 ${level.barClass}`} style={{ width: `${barWidth}%` }} />
          </div>
          {rolloverFees > 0 && (
            <p className="text-[11px] text-slate-400 tabular-nums">
              Phí đáo thẻ dự kiến (2.2%): <span className="text-amber-300">{formatVND(rolloverFees)}</span>
            </p>
          )}
        </div>
      )}
    </section>
  );
}
