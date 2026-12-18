'use client';

import { ErrorState } from '@/core/components/states/error-state';

interface DashboardErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function DashboardError({ error, reset }: DashboardErrorProps) {
  return (
    <div className="mx-auto max-w-3xl py-10">
      <ErrorState
        title="Không thể tải không gian làm việc"
        message={error.message || 'Đã có lỗi xảy ra khi kết nối dữ liệu.'}
        onRetry={reset}
      />
    </div>
  );
}
