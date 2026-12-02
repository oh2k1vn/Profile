import { formatVND } from '../constants/finance';
import type { DebtCategory, DebtRecord } from '../types/database';
import { getDaysUntilDue } from './financeCalculations';

export type CicPriorityLevel = 'critical' | 'high' | 'medium' | 'low';

export interface CicPriorityItem {
  item: DebtRecord;
  score: number;
  level: CicPriorityLevel;
  levelLabel: string;
  badgeClass: string;
  impactTag: string;
  reason: string;
  actionHint: string;
  remaining: number;
}

export interface CicAnalysisResult {
  cicScore: number;
  scoreMin: number;
  scoreMax: number;
  rankCode: string;
  tierLabel: string;
  tierClass: string;
  reviewSummary: string;
  cicAccountCount: number;
  excludedCount: number;
  nonBankCount: number;
  overdueCount: number;
  quickWinCount: number;
  tips: string[];
  priorities: CicPriorityItem[];
}

const CIC_DEFAULT_CATEGORIES: readonly DebtCategory[] = ['credit_card', 'installment', 'paylater_wallet'];

export function isMyCicAccount(item: DebtRecord): boolean {
  if (item.affectsCic !== undefined && item.affectsCic !== null && String(item.affectsCic) !== '') {
    if (typeof item.affectsCic === 'boolean') return item.affectsCic;
    return String(item.affectsCic).toLowerCase() === 'true';
  }
  return CIC_DEFAULT_CATEGORIES.includes(item.category);
}

function getCicTier(score: number): { rankCode: string; label: string; colorClass: string } {
  if (score >= 680) return { rankCode: 'Hạng A', label: 'Rất tốt (Rủi ro rất thấp)', colorClass: 'text-emerald-400' };
  if (score >= 570) return { rankCode: 'Hạng B', label: 'Khá / Tốt (Rủi ro thấp)', colorClass: 'text-sky-400' };
  if (score >= 431) return { rankCode: 'Hạng C', label: 'Trung bình', colorClass: 'text-amber-300' };
  if (score >= 322) return { rankCode: 'Hạng D', label: 'Rủi ro cao', colorClass: 'text-orange-400' };
  return { rankCode: 'Hạng E', label: 'Rủi ro rất cao', colorClass: 'text-rose-400' };
}

function scoreItemForCic(item: DebtRecord): CicPriorityItem {
  const remaining = Math.max(0, (Number(item.totalAmount) || 0) - (Number(item.paidAmount) || 0));
  const monthly = Number(item.monthlyPayment) || 0;
  const daysLeft = getDaysUntilDue(item);

  let score = 0;
  let reason = 'Duy trì thanh toán đúng hạn để tích lũy điểm lịch sử CIC.';
  let actionHint = 'Giữ lịch sử trích nợ đúng ngày.';
  let impactTag = 'Ghi nhận CIC';

  const isOverdue = item.status === 'overdue' || (daysLeft !== null && daysLeft < 0);
  if (isOverdue) {
    score += 115;
    reason = 'Đang quá hạn — có thể bị ghi nhận Nhóm 2–5 trên CIC (chiếm 60–70% trọng số điểm)';
    actionHint = 'Ưu tiên tất toán hoặc xử lý quá hạn ngay để kéo lại nhóm nợ.';
    impactTag = 'Chặn nợ nhóm 2+';
  } else if (daysLeft !== null && daysLeft < 4) {
    score += 84;
    reason = `Còn ${daysLeft} ngày đến hạn — trễ 1–2 ngày vẫn để lại vết chậm thanh toán`;
    actionHint = `Thanh toán ${formatVND(monthly || remaining)} trước hạn.`;
  } else if (daysLeft !== null && daysLeft <= 7) {
    score += 62;
    reason = `Sắp đến hạn trong ${daysLeft} ngày`;
    actionHint = `Chuẩn bị ${formatVND(monthly || remaining)} đóng đúng giờ.`;
  }

  if (item.category === 'paylater_wallet' && remaining > 0) {
    score += 24;
    if (!isOverdue) {
      reason = remaining <= 10_000_000
        ? `Ví trả sau/BNPL dư nợ nhỏ (${formatVND(remaining)}) — dễ mất điểm nếu mở nhiều app tài chính`
        : 'Khoản phi ngân hàng/ví trả sau thường bị ngân hàng lớn đánh giá thấp hơn tín dụng ngân hàng';
      actionHint = 'Tất toán dứt điểm để giảm đầu mối phi ngân hàng trên CIC.';
      impactTag = 'Giảm đầu mối BNPL';
    }
  } else if (remaining > 0 && remaining <= 10_000_000 && !isOverdue) {
    score += 30;
    reason = `Dư nợ nhỏ (${formatVND(remaining)}) dễ tất toán dứt điểm`;
    actionHint = 'Đóng sớm để giảm số đầu mối tín dụng đang mở.';
    impactTag = 'Giảm đầu mối CIC';
  }

  if (item.category === 'credit_card' && remaining > 0) {
    score += 26;
    if (!isOverdue && (daysLeft === null || daysLeft > 7)) {
      reason = 'Dư nợ thẻ cao (>50% hạn mức) hoặc đáo thẻ nhiều kỳ làm giảm điểm sử dụng tín dụng';
      actionHint = 'Trả bớt gốc trước ngày sao kê để đưa tỷ lệ sử dụng về < 30–50%.';
      impactTag = 'Hạ tỷ lệ thẻ <30%';
    }
  }

  let level: CicPriorityLevel = 'low';
  let levelLabel = 'Theo dõi';
  let badgeClass = 'bg-slate-500/20 text-slate-300 border-slate-400/30';
  if (score >= 95) {
    level = 'critical';
    levelLabel = 'Khẩn cấp';
    badgeClass = 'bg-rose-500/20 text-rose-300 border-rose-500/40';
  } else if (score >= 60) {
    level = 'high';
    levelLabel = 'Ưu tiên cao';
    badgeClass = 'bg-amber-500/20 text-amber-300 border-amber-500/40';
  } else if (score >= 30) {
    level = 'medium';
    levelLabel = 'Tối ưu CIC';
    badgeClass = 'bg-sky-500/20 text-sky-300 border-sky-400/35';
  }

  return { item, score, level, levelLabel, badgeClass, impactTag, reason, actionHint, remaining };
}

export function analyzeCicPriorities(items: DebtRecord[]): CicAnalysisResult {
  const active = items.filter((i) => i.status !== 'paid');
  const myCicItems = active.filter(isMyCicAccount);
  const excludedCount = active.length - myCicItems.length;

  const priorities = myCicItems.map(scoreItemForCic).sort((a, b) => b.score - a.score);
  const cicAccountCount = myCicItems.length;
  const nonBankCount = myCicItems.filter((i) => i.category === 'paylater_wallet').length;
  const overdueCount = priorities.filter((p) => p.level === 'critical').length;
  const quickWinCount = myCicItems.filter(
    (i) => Math.max(0, (Number(i.totalAmount) || 0) - (Number(i.paidAmount) || 0)) <= 10_000_000,
  ).length;
  const creditCardCount = myCicItems.filter((i) => i.category === 'credit_card').length;

  const totalOrig = myCicItems.reduce((s, i) => s + (Number(i.totalAmount) || 0), 0);
  const totalPaid = myCicItems.reduce((s, i) => s + Math.min(Number(i.paidAmount) || 0, Number(i.totalAmount) || 0), 0);

  let cicScore = 705;
  if (overdueCount > 0) cicScore -= 145 + (overdueCount - 1) * 75;
  cicScore -= Math.max(0, cicAccountCount - 2) * 22;
  cicScore -= nonBankCount * 20;
  cicScore -= creditCardCount * 18;
  if (totalOrig > 0 && totalPaid / totalOrig >= 0.2) cicScore += 15;
  cicScore = Math.max(150, Math.min(750, cicScore));

  const scoreMin = Math.max(150, cicScore - 20);
  const scoreMax = Math.min(750, cicScore + 20);
  const tier = getCicTier(cicScore);

  const reviewParts: string[] = [];
  if (cicAccountCount === 0) {
    reviewParts.push('Hiện không có khoản vay đứng tên bạn tính vào CIC.');
  } else if (overdueCount > 0) {
    reviewParts.push(`Hồ sơ đang ở ${tier.rankCode} (${scoreMin}–${scoreMax}) do có ${overdueCount} khoản quá hạn đứng tên bạn.`);
  } else {
    reviewParts.push(`Hồ sơ ước tính ${tier.rankCode} (${scoreMin}–${scoreMax}/750): chưa ghi nhận quá hạn trên ${cicAccountCount} khoản đứng tên bạn.`);
  }
  if (excludedCount > 0) {
    reviewParts.push(`Đã loại trừ ${excludedCount} khoản không đứng tên bạn khỏi điểm & hạng CIC.`);
  }

  const tips: string[] = [];
  if (overdueCount > 0) tips.push('Tất toán ngay khoản quá hạn đứng tên bạn để tránh bị xếp Nhóm 2+ trên CIC.');
  if (nonBankCount > 0) tips.push(`Giảm ${nonBankCount} đầu mối ví trả sau/BNPL để tăng điểm tin cậy khi vay ngân hàng.`);
  if (creditCardCount > 0) tips.push('Trả bớt gốc thẻ tín dụng trước ngày sao kê để duy trì mức sử dụng < 30–50%.');
  tips.push('Không nộp hồ sơ vay nhiều nơi cùng lúc để tránh tăng tần suất tra cứu CIC.');

  return {
    cicScore,
    scoreMin,
    scoreMax,
    rankCode: tier.rankCode,
    tierLabel: tier.label,
    tierClass: tier.colorClass,
    reviewSummary: reviewParts.join(' '),
    cicAccountCount,
    excludedCount,
    nonBankCount,
    overdueCount,
    quickWinCount,
    tips: tips.slice(0, 3),
    priorities,
  };
}
