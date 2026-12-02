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
  cicScore: number; // Thang điểm CIC Việt Nam: 150 - 750
  tierLabel: string;
  tierClass: string;
  cicAccountCount: number;
  nonBankCount: number;
  overdueCount: number;
  quickWinCount: number;
  tips: string[];
  priorities: CicPriorityItem[];
}

const CIC_REPORTED_CATEGORIES: readonly DebtCategory[] = ['credit_card', 'installment', 'paylater_wallet'];

function isCicReported(category: DebtCategory): boolean {
  return CIC_REPORTED_CATEGORIES.includes(category);
}

function getCicTier(score: number): { label: string; colorClass: string } {
  if (score >= 680) return { label: 'Hạng A • Rất tốt', colorClass: 'text-emerald-400' };
  if (score >= 570) return { label: 'Khá / Tốt', colorClass: 'text-sky-400' };
  if (score >= 431) return { label: 'Trung bình', colorClass: 'text-amber-300' };
  if (score >= 322) return { label: 'Rủi ro cao', colorClass: 'text-orange-400' };
  return { label: 'Rủi ro rất cao', colorClass: 'text-rose-400' };
}

function scoreItemForCic(item: DebtRecord): CicPriorityItem {
  const total = Number(item.totalAmount) || 0;
  const paid = Number(item.paidAmount) || 0;
  const remaining = Math.max(0, total - paid);
  const monthly = Number(item.monthlyPayment) || 0;
  const daysLeft = getDaysUntilDue(item);
  const cicReported = isCicReported(item.category);

  let score = 0;
  let reason = 'Thanh toán định kỳ ổn định để tích lũy lịch sử tín dụng.';
  let actionHint = 'Duy trì trích nợ đúng hạn.';
  let impactTag = cicReported ? 'Ghi nhận CIC' : 'Dòng tiền cá nhân';

  const isOverdue = item.status === 'overdue' || (daysLeft !== null && daysLeft < 0);
  if (isOverdue) {
    score += cicReported ? 110 : 75;
    reason = 'Quá hạn làm rớt nhóm nợ CIC (Nhóm 2–5), ảnh hưởng nặng nhất (60–70% trọng số)';
    actionHint = 'Xử lý tất toán ngay để chặn vết trễ hạn trên CIC.';
    impactTag = 'Chặn nợ nhóm 2+';
  } else if (daysLeft !== null && daysLeft < 4) {
    score += cicReported ? 82 : 55;
    reason = `Còn ${daysLeft} ngày đến hạn — trễ dù 1–2 ngày vẫn ghi nhận chậm thanh toán`;
    actionHint = `Thanh toán ${formatVND(monthly || remaining)} trước ngày đáo hạn.`;
  } else if (daysLeft !== null && daysLeft <= 7) {
    score += cicReported ? 60 : 40;
    reason = `Sắp đến hạn trong ${daysLeft} ngày`;
    actionHint = `Chuẩn bị ${formatVND(monthly || remaining)} để đóng đúng giờ.`;
  }

  if (item.category === 'paylater_wallet' && remaining > 0) {
    score += 24;
    if (!isOverdue) {
      reason = remaining <= 10_000_000
        ? `Ví trả sau / BNPL dư nợ nhỏ (${formatVND(remaining)}) — giảm điểm khi mở nhiều app tài chính`
        : 'Khoản phi ngân hàng / ví trả sau dễ bị ngân hàng lớn đánh giá thấp hơn tín dụng ngân hàng';
      actionHint = 'Ưu tiên tất toán dứt điểm để làm gọn đầu mối phi ngân hàng trên CIC.';
      impactTag = 'Giảm đầu mối BNPL';
    }
  } else if (cicReported && remaining > 0 && remaining <= 10_000_000 && !isOverdue) {
    score += 32;
    reason = `Dư nợ nhỏ (${formatVND(remaining)}) dễ đóng dứt điểm`;
    actionHint = 'Tất toán sớm để giảm số đầu mối tín dụng đang mở.';
    impactTag = 'Giảm đầu mối CIC';
  }

  if (item.category === 'credit_card' && remaining > 0) {
    score += 26;
    if (!isOverdue && (daysLeft === null || daysLeft > 7)) {
      reason = 'Dư nợ thẻ cao sát hạn mức (>50%) hoặc đáo thẻ nhiều kỳ làm giảm điểm sử dụng tín dụng';
      actionHint = 'Thanh toán bớt gốc trước ngày sao kê để đưa tỷ lệ sử dụng về dưới 30–50%.';
      impactTag = 'Hạ tỷ lệ thẻ <30%';
    }
  }

  if (!cicReported && !isOverdue) {
    score += 10;
    reason = 'Khoản cá nhân (không lên CIC) — giữ uy tín, ưu tiên dòng tiền cho nhóm CIC trước';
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
  const priorities = active.map(scoreItemForCic).sort((a, b) => b.score - a.score);

  const cicAccountCount = active.filter((i) => isCicReported(i.category)).length;
  const nonBankCount = active.filter((i) => i.category === 'paylater_wallet').length;
  const overdueCount = priorities.filter((p) => p.level === 'critical').length;
  const quickWinCount = active.filter(
    (i) => isCicReported(i.category) && Math.max(0, (Number(i.totalAmount) || 0) - (Number(i.paidAmount) || 0)) <= 10_000_000,
  ).length;
  const creditCardCount = active.filter((i) => i.category === 'credit_card').length;

  // Ước tính trên thang điểm CIC 150 - 750
  let cicScore = 710;
  cicScore -= overdueCount * 145;
  cicScore -= Math.max(0, cicAccountCount - 2) * 28;
  cicScore -= nonBankCount * 22;
  cicScore -= creditCardCount * 18;
  cicScore = Math.max(150, Math.min(750, cicScore));

  const tier = getCicTier(cicScore);
  const tips: string[] = [];
  if (overdueCount > 0) tips.push('Xử lý dứt điểm khoản quá hạn trước — lịch sử thanh toán quyết định 60–70% điểm CIC.');
  if (nonBankCount > 0) tips.push(`Đang có ${nonBankCount} khoản ví trả sau/BNPL: nên tất toán gọn để tránh mất điểm với ngân hàng lớn.`);
  if (creditCardCount > 0) tips.push('Thanh toán bớt gốc thẻ tín dụng trước ngày sao kê để duy trì mức sử dụng < 30–50% hạn mức.');
  tips.push('Không nộp hồ sơ vay nhiều nơi cùng lúc để tránh tăng tần suất tra cứu CIC.');

  return {
    cicScore,
    tierLabel: tier.label,
    tierClass: tier.colorClass,
    cicAccountCount,
    nonBankCount,
    overdueCount,
    quickWinCount,
    tips: tips.slice(0, 3),
    priorities,
  };
}
