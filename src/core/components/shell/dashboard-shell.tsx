'use client';

import { ShieldAlert } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import type { SessionUser } from '@/core/auth/session';
import { ALL_WORKSPACES_ID } from '@/core/auth/workspace-constants';
import { EmptyState } from '@/core/components/states/empty-state';
import type { WorkspaceWithOwner } from '@/core/db/schema';
import {
  getModuleById,
  isModuleAllowedForWorkspace,
} from '@/core/registry/module-registry';
import { useAppStore } from '@/core/stores/use-app-store';
import { AppSidebar } from './app-sidebar';
import { TopHeader } from './top-header';

interface DashboardShellProps {
  user: SessionUser;
  workspaces: WorkspaceWithOwner[];
  children: ReactNode;
}

export function DashboardShell({
  user,
  workspaces,
  children,
}: DashboardShellProps) {
  const { activeWorkspaceId, setActiveWorkspaceId } = useAppStore();

  useEffect(() => {
    const isAllAllowed =
      user.role === 'admin' && activeWorkspaceId === ALL_WORKSPACES_ID;
    const isValid =
      isAllAllowed || workspaces.some((ws) => ws.id === activeWorkspaceId);
    if (!isValid && workspaces.length > 0) {
      if (user.role === 'admin') {
        setActiveWorkspaceId(ALL_WORKSPACES_ID);
        return;
      }
      const fallback =
        workspaces.find((ws) => ws.userId === user.id && ws.isDefault) ??
        workspaces.find((ws) => ws.isDefault) ??
        workspaces[0];
      if (fallback) {
        setActiveWorkspaceId(fallback.id);
      }
    }
  }, [activeWorkspaceId, setActiveWorkspaceId, user.id, user.role, workspaces]);

  const pathname = usePathname();
  const activeWorkspace = workspaces.find((ws) => ws.id === activeWorkspaceId);
  const firstSegment = pathname.split('/').filter(Boolean)[0];
  const matchedModule = firstSegment ? getModuleById(firstSegment) : undefined;
  const isRouteAllowed = matchedModule
    ? isModuleAllowedForWorkspace(
        matchedModule.id,
        user.role,
        activeWorkspace?.allowedModules,
      )
    : true;

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <AppSidebar userRole={user.role} workspaces={workspaces} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopHeader user={user} workspaces={workspaces} />
        <main className="flex-1 overflow-y-auto p-6">
          {isRouteAllowed ? (
            children
          ) : (
            <EmptyState
              icon={ShieldAlert}
              title="Chưa được cấp quyền truy cập module"
              description={`Workspace "${activeWorkspace?.name ?? 'hiện tại'}" chưa được cấp quyền sử dụng module này. Hãy liên hệ quản trị viên hoặc chuyển sang Workspace khác.`}
            />
          )}
        </main>
      </div>
    </div>
  );
}
