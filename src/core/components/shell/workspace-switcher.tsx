'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Check, ChevronsUpDown, Loader2, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { createWorkspaceAction } from '@/core/actions/workspace-actions';
import type { WorkspaceRow } from '@/core/db/schema';
import { cn } from '@/core/lib/utils';
import { ModuleIcon } from '@/core/registry/icon-resolver';
import { useAppStore } from '@/core/stores/use-app-store';

interface WorkspaceSwitcherProps {
  workspaces: WorkspaceRow[];
}

const newWorkspaceSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Tên tối thiểu 2 ký tự')
    .max(50, 'Tên tối đa 50 ký tự'),
});

type NewWorkspaceValues = z.infer<typeof newWorkspaceSchema>;

export function WorkspaceSwitcher({ workspaces }: WorkspaceSwitcherProps) {
  const router = useRouter();
  const { activeWorkspaceId, setActiveWorkspaceId } = useAppStore();
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<NewWorkspaceValues>({
    resolver: zodResolver(newWorkspaceSchema),
    defaultValues: { name: '' },
  });

  const activeWorkspace =
    workspaces.find((w) => w.id === activeWorkspaceId) ??
    workspaces.find((w) => w.isDefault) ??
    workspaces[0];

  function handleSelect(workspaceId: string) {
    setActiveWorkspaceId(workspaceId);
    setOpen(false);
    setCreating(false);
    router.refresh();
  }

  function onCreateSubmit(values: NewWorkspaceValues) {
    setServerError(null);
    startTransition(async () => {
      const result = await createWorkspaceAction({
        name: values.name,
        icon: 'briefcase',
      });
      if (!result.success) {
        setServerError(result.error);
        toast.error(result.error);
        return;
      }
      toast.success(`Đã tạo Workspace "${result.data.name}"!`);
      setActiveWorkspaceId(result.data.id);
      reset();
      setCreating(false);
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-accent"
      >
        <ModuleIcon
          name={activeWorkspace?.icon ?? 'briefcase'}
          className="h-4 w-4 text-muted-foreground"
        />
        <span className="max-w-[140px] truncate">
          {activeWorkspace?.name ?? 'Chọn Workspace'}
        </span>
        <ChevronsUpDown className="h-3.5 w-3.5 text-muted-foreground" />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Danh sách Workspace"
          className="absolute left-0 top-full z-50 mt-2 w-64 rounded-xl border border-border bg-popover p-2 shadow-lg"
        >
          <div className="px-2 py-1 text-xs font-medium text-muted-foreground">
            Workspaces
          </div>
          <div className="mt-1 space-y-0.5">
            {workspaces.map((ws) => {
              const isSelected = ws.id === activeWorkspace?.id;
              return (
                <button
                  key={ws.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => handleSelect(ws.id)}
                  className={cn(
                    'flex w-full items-center justify-between rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-accent',
                    isSelected && 'bg-accent text-accent-foreground',
                  )}
                >
                  <span className="flex items-center gap-2 truncate">
                    <ModuleIcon
                      name={ws.icon}
                      className="h-4 w-4 text-muted-foreground"
                    />
                    <span className="truncate">{ws.name}</span>
                  </span>
                  {isSelected && <Check className="h-3.5 w-3.5 text-primary" />}
                </button>
              );
            })}
          </div>

          <div className="mt-2 border-t border-border pt-2">
            {!creating ? (
              <button
                type="button"
                onClick={() => setCreating(true)}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <Plus className="h-3.5 w-3.5" />
                Tạo Workspace mới
              </button>
            ) : (
              <form
                onSubmit={handleSubmit(onCreateSubmit)}
                className="space-y-2 p-1"
              >
                <input
                  type="text"
                  placeholder="Tên workspace..."
                  autoFocus
                  className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  {...register('name')}
                />
                {errors.name && (
                  <p className="text-xs text-destructive">
                    {errors.name.message}
                  </p>
                )}
                {serverError && (
                  <p className="text-xs text-destructive">{serverError}</p>
                )}
                <div className="flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setCreating(false);
                      setServerError(null);
                    }}
                    className="rounded-md px-2 py-1 text-xs text-muted-foreground hover:text-foreground"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={isPending}
                    className="inline-flex items-center gap-1 rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                  >
                    {isPending && <Loader2 className="h-3 w-3 animate-spin" />}
                    Tạo
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
