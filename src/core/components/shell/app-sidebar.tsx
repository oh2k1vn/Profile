'use client';

import { Layers, LayoutDashboard } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { UserRole, WorkspaceWithOwner } from '@/core/db/schema/core';
import { cn } from '@/core/lib/utils';
import { resolveModuleIcon } from '@/core/registry/icon-resolver';
import {
  getEnabledModules,
  MODULE_GROUPS,
} from '@/core/registry/module-registry';
import type { ModuleDefinition, ModuleGroup } from '@/core/registry/types';
import { useAppStore } from '@/core/stores/use-app-store';

interface AppSidebarProps {
  userRole: UserRole;
  workspaces: WorkspaceWithOwner[];
}

export function AppSidebar({ userRole, workspaces }: AppSidebarProps) {
  const pathname = usePathname();
  const sidebarOpen = useAppStore((state) => state.sidebarOpen);
  const activeWorkspaceId = useAppStore((state) => state.activeWorkspaceId);
  const activeWorkspace = workspaces.find((ws) => ws.id === activeWorkspaceId);
  const enabledModules = getEnabledModules(
    userRole,
    activeWorkspace?.allowedModules,
  );

  const groupedModules = enabledModules.reduce<
    Partial<Record<ModuleGroup, ModuleDefinition[]>>
  >((acc, mod) => {
    const list = acc[mod.group] ?? [];
    list.push(mod);
    acc[mod.group] = list;
    return acc;
  }, {});

  const orderedGroups = Object.values(MODULE_GROUPS)
    .sort((a, b) => a.order - b.order)
    .filter((group) => (groupedModules[group.id]?.length ?? 0) > 0);

  if (!sidebarOpen) {
    return null;
  }

  return (
    <aside
      aria-label="Điều hướng chính"
      className="flex h-screen w-64 shrink-0 flex-col border-r border-border bg-card"
    >
      <div className="flex h-14 items-center gap-2.5 border-b border-border px-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Layers className="h-4 w-4" />
        </div>
        <span className="text-sm font-semibold tracking-tight text-foreground">
          Modular Hub
        </span>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto p-3">
        <div>
          <Link
            href="/"
            className={cn(
              'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
              pathname === '/'
                ? 'bg-accent text-accent-foreground'
                : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground',
            )}
          >
            <LayoutDashboard className="h-4 w-4" />
            <span>Tổng quan</span>
          </Link>
        </div>

        {orderedGroups.map((group) => {
          const modules = groupedModules[group.id] ?? [];
          return (
            <div key={group.id} className="space-y-1">
              <div className="px-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                {group.label}
              </div>
              <div className="space-y-0.5">
                {modules.map((mod) => {
                  const Icon = resolveModuleIcon(mod.iconName);
                  const isActive =
                    pathname === mod.route ||
                    pathname.startsWith(`${mod.route}/`);

                  return (
                    <Link
                      key={mod.id}
                      href={mod.route}
                      className={cn(
                        'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-accent text-accent-foreground'
                          : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground',
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{mod.name}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-border p-3 text-xs text-muted-foreground">
        Core Shell v1.0 · Free-Tier Optimized
      </div>
    </aside>
  );
}
