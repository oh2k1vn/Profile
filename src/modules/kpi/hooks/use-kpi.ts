'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  deleteKpiItemAction,
  getKpiOverviewAction,
  upsertKpiItemAction,
  upsertKpiTargetAction,
} from '../actions/kpi-actions';
import type { KpiItemInput, KpiTargetInput } from '../schemas/kpi-schema';
import type { KpiFilterParams, KpiOverviewResult } from '../types';

export function useKpiOverview(params: KpiFilterParams) {
  return useQuery<KpiOverviewResult, Error>({
    queryKey: ['kpi-overview', params],
    enabled: Boolean(params.workspaceId),
    queryFn: async () => {
      const result = await getKpiOverviewAction(params);
      if (!result.success) {
        throw new Error(result.error);
      }
      return result.data;
    },
  });
}

export function useUpsertKpiItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: KpiItemInput) => {
      const result = await upsertKpiItemAction(input);
      if (!result.success) {
        throw new Error(result.error);
      }
      return result.data;
    },
    onSuccess: (_data, variables) => {
      toast.success(
        variables.id ? 'Đã cập nhật mục KPI!' : 'Đã thêm mục KPI mới!',
      );
      void queryClient.invalidateQueries({ queryKey: ['kpi-overview'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
}

export function useDeleteKpiItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { id: string; workspaceId: string }) => {
      const result = await deleteKpiItemAction(input);
      if (!result.success) {
        throw new Error(result.error);
      }
      return result.data;
    },
    onSuccess: () => {
      toast.success('Đã xóa mục KPI!');
      void queryClient.invalidateQueries({ queryKey: ['kpi-overview'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
}

export function useUpsertKpiTarget() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: KpiTargetInput) => {
      const result = await upsertKpiTargetAction(input);
      if (!result.success) {
        throw new Error(result.error);
      }
      return result.data;
    },
    onSuccess: () => {
      toast.success('Đã lưu chỉ tiêu KPI kỳ vọng!');
      void queryClient.invalidateQueries({ queryKey: ['kpi-overview'] });
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
}
