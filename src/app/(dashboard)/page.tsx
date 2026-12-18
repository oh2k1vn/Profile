import { redirect } from 'next/navigation';
import {
  ensureUserAndWorkspaces,
  getSessionUser,
} from '@/core/auth/session';
import { DashboardOverview } from '@/core/components/dashboard/dashboard-overview';

export default async function DashboardOverviewPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect('/login');
  }

  const userWorkspaces = await ensureUserAndWorkspaces(user);

  return <DashboardOverview user={user} workspaces={userWorkspaces} />;
}
