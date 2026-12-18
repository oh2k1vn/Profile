'use client';

import { Loader2, LogOut, PanelLeft, UserCog } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { signOutAction } from '@/core/auth/actions';
import type { SessionUser } from '@/core/auth/session';
import type { WorkspaceWithOwner } from '@/core/db/schema';
import { useAppStore } from '@/core/stores/use-app-store';
import { WorkspaceSwitcher } from './workspace-switcher';

interface TopHeaderProps {
  user: SessionUser;
  workspaces: WorkspaceWithOwner[];
}

export function TopHeader({ user, workspaces }: TopHeaderProps) {
  const toggleSidebar = useAppStore((state) => state.toggleSidebar);
  const [confirmSignOutOpen, setConfirmSignOutOpen] = useState(false);
  const [isSigningOut, startSignOutTransition] = useTransition();

  useEffect(() => {
    if (!confirmSignOutOpen) {
      return;
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !isSigningOut) {
        setConfirmSignOutOpen(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirmSignOutOpen, isSigningOut]);

  function handleConfirmSignOut() {
    startSignOutTransition(async () => {
      toast.success('Đã đăng xuất!');
      await signOutAction();
    });
  }

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-border bg-card/50 px-4">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label="Đóng hoặc mở thanh bên"
          className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <PanelLeft className="h-4 w-4" />
        </button>

        <WorkspaceSwitcher
          workspaces={workspaces}
          currentUserId={user.id}
          userRole={user.role}
        />
      </div>

      <div className="flex items-center gap-2">
        <Link
          href="/account"
          title="Quản lý tài khoản"
          className="hidden items-center gap-1.5 rounded-md px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground md:inline-flex"
        >
          <UserCog className="h-3.5 w-3.5" />
          <span className="max-w-[160px] truncate">{user.email}</span>
        </Link>
        <button
          type="button"
          onClick={() => setConfirmSignOutOpen(true)}
          aria-label="Đăng xuất"
          title="Đăng xuất"
          className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>

      {confirmSignOutOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="signout-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm"
          onClick={() => {
            if (!isSigningOut) {
              setConfirmSignOutOpen(false);
            }
          }}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-border bg-card p-5 shadow-lg"
            onClick={(event) => event.stopPropagation()}
          >
            <h2
              id="signout-dialog-title"
              className="text-base font-semibold text-foreground"
            >
              Xác nhận đăng xuất
            </h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Bạn có chắc chắn muốn đăng xuất khỏi tài khoản{' '}
              <span className="font-medium text-foreground">{user.email}</span>?
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isSigningOut}
                onClick={() => setConfirmSignOutOpen(false)}
                className="rounded-md border border-border bg-background px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-accent disabled:opacity-50"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={isSigningOut}
                onClick={handleConfirmSignOut}
                className="inline-flex items-center gap-1.5 rounded-md bg-destructive px-3 py-1.5 text-sm font-medium text-destructive-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSigningOut && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Đăng xuất
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
