import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Lightbulb, ShieldAlert, Sparkles } from 'lucide-react';
import { formatVND } from '../../constants/finance';
import { audioService } from '../../services/audioService';
import type { DebtRecord } from '../../types/database';
import { analyzeCicPriorities } from '../../utils/cicAdvisor';

interface FinanceCicAdvisorProps {
  items: DebtRecord[];
  onSelectItem: (item: DebtRecord) => void;
}

export default function FinanceCicAdvisor({ items, onSelectItem }: FinanceCicAdvisorProps) {
  const [expanded, setExpanded] = useState(true);
  const [showAll, setShowAll] = useState(false);

  const analysis = useMemo(() => analyzeCicPriorities(items), [items]);
  if (items.filter((i) => i.status !== 'paid').length === 0) return null;

  const visibleList = showAll ? analysis.priorities : analysis.priorities.slice(0, 3);
  const scorePct = Math.round(((analysis.cicScore - 150) / (750 - 150)) * 100);

  return (
    <section className="liquid-glass rounded-3xl p-4 sm:p-5 space-y-3.5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={() => {
            audioService.playClick();
            setExpanded((prev) => !prev);
          }}
          className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
        >
          <div className="w-8 h-8 rounded-xl bg-indigo-500/15 border border-indigo-400/30 flex items-center justify-center text-indigo-400 shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h2 className="text-sm font-semibold text-white">Review &amp; Nuôi Điểm CIC</h2>
              {expanded ? (
                <ChevronUp className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              )}
            </div>
            <p className="text-[11px] text-slate-400">
              Chỉ tính các khoản đứng tên bạn (loại trừ khoản người khác)
            </p>
          </div>
        </button>

        <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 pl-10 sm:pl-0">
          <span className={`text-xs font-medium whitespace-nowrap ${analysis.tierClass}`}>
            {analysis.rankCode} • {analysis.tierLabel}
          </span>
          <span className="liquid-glass-pill rounded-full px-3 py-1 text-xs font-semibold text-white tabular-nums whitespace-nowrap">
            {analysis.scoreMin}–{analysis.scoreMax}/750
          </span>
        </div>
      </div>

      {expanded && (
        <div className="space-y-3">
          <div className="liquid-glass-pill rounded-2xl px-3.5 py-2.5 text-[11px] text-slate-200 leading-relaxed">
            {analysis.reviewSummary}
          </div>

          <div className="space-y-1">
            <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-rose-400 via-amber-300 to-emerald-400 transition-all duration-300"
                style={{ width: `${scorePct}%` }}
              />
            </div>
            <div className="flex justify-between text-[10px] text-slate-500 tabular-nums">
              <span>150 <span className="hidden sm:inline">(Hạng E)</span></span>
              <span>431 <span className="hidden sm:inline">(Hạng C)</span></span>
              <span>570 <span className="hidden sm:inline">(Hạng B)</span></span>
              <span>680–750 <span className="hidden sm:inline">(Hạng A)</span></span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
            <div className="liquid-glass-pill rounded-2xl px-2.5 py-2">
              <p className="text-[10px] text-slate-400 truncate">Tính CIC của tôi</p>
              <p className="text-xs sm:text-sm font-semibold text-sky-300 tabular-nums">{analysis.cicAccountCount}</p>
            </div>
            <div className="liquid-glass-pill rounded-2xl px-2.5 py-2">
              <p className="text-[10px] text-slate-400 truncate">Không tính CIC</p>
              <p className="text-xs sm:text-sm font-semibold text-slate-300 tabular-nums">{analysis.excludedCount}</p>
            </div>
            <div className="liquid-glass-pill rounded-2xl px-2.5 py-2">
              <p className="text-[10px] text-slate-400 truncate">Quá hạn CIC</p>
              <p className={`text-xs sm:text-sm font-semibold tabular-nums ${analysis.overdueCount > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                {analysis.overdueCount}
              </p>
            </div>
            <div className="liquid-glass-pill rounded-2xl px-2.5 py-2">
              <p className="text-[10px] text-slate-400 truncate">Dễ tất toán (≤10tr)</p>
              <p className="text-xs sm:text-sm font-semibold text-amber-300 tabular-nums">{analysis.quickWinCount}</p>
            </div>
          </div>

          {visibleList.length > 0 && (
            <div className="space-y-2">
              {visibleList.map((entry, idx) => (
                <div
                  key={entry.item.id}
                  onClick={() => {
                    audioService.playClick();
                    onSelectItem(entry.item);
                  }}
                  className="liquid-glass-pill rounded-2xl p-3 hover:border-white/25 transition cursor-pointer space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[11px] font-semibold text-slate-400 tabular-nums shrink-0">#{idx + 1}</span>
                      <span className="text-xs font-semibold text-white truncate">{entry.item.title}</span>
                    </div>
                    <span className="text-xs font-semibold text-white whitespace-nowrap tabular-nums shrink-0">
                      {formatVND(entry.remaining)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium whitespace-nowrap ${entry.badgeClass}`}>
                      {entry.levelLabel}
                    </span>
                    <span className="rounded-full bg-white/5 border border-white/10 px-2 py-0.5 text-[10px] text-slate-300 whitespace-nowrap">
                      {entry.impactTag}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 flex items-start gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 text-sky-400 shrink-0 mt-0.5" />
                    <span>
                      {entry.reason}. <span className="text-sky-300">{entry.actionHint}</span>
                    </span>
                  </p>
                </div>
              ))}
            </div>
          )}

          {analysis.priorities.length > 3 && (
            <button
              type="button"
              onClick={() => {
                audioService.playClick();
                setShowAll((prev) => !prev);
              }}
              className="text-[11px] text-sky-400 hover:text-sky-300 transition cursor-pointer"
            >
              {showAll ? 'Thu gọn danh sách ưu tiên' : `Xem tất cả ${analysis.priorities.length} khoản tính CIC`}
            </button>
          )}

          <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-3 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-amber-300">
              <Lightbulb className="w-3.5 h-3.5 shrink-0" />
              <span>Nguyên tắc nuôi CIC đẹp</span>
            </div>
            <ul className="space-y-1 text-[11px] text-slate-300 list-disc pl-4">
              {analysis.tips.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
