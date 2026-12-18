import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import {
  ensureUserAndWorkspaces,
  getSessionUser,
} from '@/core/auth/session';
import { DashboardShell } from '@/core/components/shell/dashboard-shell';

export const dynamic = 'force-dynamic';

export default async function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) {
    redirect('/login');
  }

  const userWorkspaces = await ensureUserAndWorkspaces(user);

  return (
    <DashboardShell user={user} workspaces={userWorkspaces}>
      {children}
    </DashboardShell>
  );
}
