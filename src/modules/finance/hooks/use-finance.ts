'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  deleteDebtAction,
  deleteTransactionAction,
  getFinanceOverviewAction,
  upsertDebtAction,
  upsertTransactionAction,
} from '../actions/finance-actions';
import type { DebtInput, TransactionInput } from '../schemas/finance-schema';
import type { FinanceFilterParams, FinanceOverviewResult } from '../types';

export function useFinanceOverview(params: FinanceFilterParams) {
  return useQuery<FinanceOverviewResult, Error>({
    queryKey: ['finance-overview', params],
    enabled: Boolean(params.workspaceId),
    queryFn: async () => {
      const result = await getFinanceOverviewAction(params);
      if (!result.success) {
        throw new Error(result.error);
      }
      return result.data;
    },
  });
}

export function useUpsertDebt() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: DebtInput) => {
      const result = await upsertDebtAction(input);
      if (!result.success) {
        throw new Error(result.error);
      }
      return result.data;
    },
    onSuccess: (_data, variables) => {
      toast.success(
        variables.id ? 'Đã cập nhật khoản nợ/tín dụng!' : 'Đã thêm khoản nợ/tín dụng!',
      );
      void queryClient.invalidateQueries({ queryKey: ['finance-overview'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
}

export function useDeleteDebt() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { id: string; workspaceId: string }) => {
      const result = await deleteDebtAction(input);
      if (!result.success) {
        throw new Error(result.error);
      }
      return result.data;
    },
    onSuccess: () => {
      toast.success('Đã xóa khoản nợ/tín dụng!');
      void queryClient.invalidateQueries({ queryKey: ['finance-overview'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
}

export function useUpsertTransaction() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: TransactionInput) => {
      const result = await upsertTransactionAction(input);
      if (!result.success) {
        throw new Error(result.error);
      }
      return result.data;
    },
    onSuccess: (_data, variables) => {
      toast.success(
        variables.id ? 'Đã cập nhật giao dịch!' : 'Đã ghi nhận giao dịch!',
      );
      void queryClient.invalidateQueries({ queryKey: ['finance-overview'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
}

export function useDeleteTransaction() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { id: string; workspaceId: string }) => {
      const result = await deleteTransactionAction(input);
      if (!result.success) {
        throw new Error(result.error);
      }
      return result.data;
    },
    onSuccess: () => {
      toast.success('Đã xóa giao dịch!');
      void queryClient.invalidateQueries({ queryKey: ['finance-overview'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
}
