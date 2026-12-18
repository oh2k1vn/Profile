import type {
  kpiCategoryValues,
  KpiMetadata,
  kpiStatusValues,
  prtSizeValues,
} from './schemas/kpi-schema';

export type KpiCategory = (typeof kpiCategoryValues)[number];
export type PrtSize = (typeof prtSizeValues)[number];
export type KpiStatus = (typeof kpiStatusValues)[number];

export interface KpiItemDTO {
  id: string;
  workspaceId: string;
  title: string;
  category: KpiCategory;
  prtSize: PrtSize | null;
  status: KpiStatus;
  periodKey: string;
  startedAt: string | null;
  devCompletedAt: string | null;
  bugFixedAt: string | null;
  metadata: KpiMetadata;
  createdAt: string;
  updatedAt: string;
}

export interface KpiTargetDTO {
  periodKey: string;
  targetSmall: number;
  targetMedium: number;
  targetLarge: number;
}

export interface PrtGapSummary {
  size: PrtSize;
  target: number;
  actualAchieved: number;
  inProgressCount: number;
  missingCount: number;
}

export interface KpiStatsSummary {
  totalItems: number;
  byCategory: Record<KpiCategory, number>;
  byStatus: Record<KpiStatus, number>;
  avgDevDays: number | null;
  avgBugFixDays: number | null;
  pendingDevCount: number;
  pendingBugFixCount: number;
  prtGaps: PrtGapSummary[];
  totalMissingPrt: number;
}

export interface KpiOverviewResult {
  items: KpiItemDTO[];
  totalCount: number;
  page: number;
  limit: number;
  target: KpiTargetDTO;
  stats: KpiStatsSummary;
}

export interface KpiFilterParams {
  workspaceId: string;
  periodKey: string;
  category?: KpiCategory | 'all';
  status?: KpiStatus | 'all';
  prtSize?: PrtSize | 'all';
  page?: number;
  limit?: number;
}
