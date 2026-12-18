import { PageSkeleton } from '@/core/components/states/page-skeleton';

export default function DashboardLoading() {
  return (
    <div className="mx-auto max-w-5xl">
      <PageSkeleton />
    </div>
  );
}
