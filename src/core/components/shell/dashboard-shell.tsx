'use client';

import { useEffect, type ReactNode } from 'react';
import type { SessionUser } from '@/core/auth/session';
import type { WorkspaceRow } from '@/core/db/schema';
import { useAppStore } from '@/core/stores/use-app-store';
import { AppSidebar } from './app-sidebar';
import { TopHeader } from './top-header';

interface DashboardShellProps {
  user: SessionUser;
  workspaces: WorkspaceRow[];
  children: ReactNode;
}

export function DashboardShell({
  user,
  workspaces,
  children,
}: DashboardShellProps) {
  const { activeWorkspaceId, setActiveWorkspaceId } = useAppStore();

  useEffect(() => {
    const isValid = workspaces.some((ws) => ws.id === activeWorkspaceId);
    if (!isValid && workspaces.length > 0) {
      const fallback = workspaces.find((ws) => ws.isDefault) ?? workspaces[0];
      if (fallback) {
        setActiveWorkspaceId(fallback.id);
      }
    }
  }, [activeWorkspaceId, setActiveWorkspaceId, workspaces]);

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <AppSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopHeader user={user} workspaces={workspaces} />
        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>
    </div>
  );
}
