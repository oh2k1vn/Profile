'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowUpRight,
  FolderPlus,
  KeyRound,
  Loader2,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import {
  createUserWithWorkspaceAction,
  createWorkspaceForUserAction,
  deleteUserAction,
  deleteWorkspaceAction,
  listUsersWithWorkspacesAction,
  resetUserPasswordAction,
  updateUserAction,
  updateWorkspacePermissionsAction,
  type AdminUserItemDTO,
  type AdminWorkspaceDTO,
} from '@/core/actions/admin-actions';
import { EmptyState } from '@/core/components/states/empty-state';
import { ErrorState } from '@/core/components/states/error-state';
import { PageSkeleton } from '@/core/components/states/page-skeleton';
import { ModuleIcon } from '@/core/registry/icon-resolver';
import { getAssignableModules } from '@/core/registry/module-registry';
import { useAppStore } from '@/core/stores/use-app-store';

interface AdminUsersViewProps {
  currentAdminId: string;
}

const createUserSchema = z.object({
  username: z
    .string()
    .trim()
    .min(2, 'Tên đăng nhập tối thiểu 2 ký tự')
    .max(60, 'Tên đăng nhập tối đa 60 ký tự')
    .regex(/^[a-zA-Z0-9._@-]+$/, 'Chỉ gồm chữ, số và . _ @ -'),
  fullName: z.string().trim().min(1, 'Vui lòng nhập họ tên').max(80),
  password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự'),
  workspaceName: z
    .string()
    .trim()
    .min(2, 'Tên Workspace tối thiểu 2 ký tự')
    .max(50, 'Tên Workspace tối đa 50 ký tự'),
  role: z.enum(['user', 'admin']),
});

type CreateUserFormValues = z.infer<typeof createUserSchema>;

const editUserSchema = z.object({
  fullName: z.string().trim().min(1, 'Vui lòng nhập họ tên').max(80),
  role: z.enum(['user', 'admin']),
  isActive: z.boolean(),
});

type EditUserFormValues = z.infer<typeof editUserSchema>;

const resetPasswordSchema = z
  .object({
    newPassword: z.string().min(6, 'Mật khẩu mới tối thiểu 6 ký tự'),
    confirmPassword: z.string().min(1, 'Vui lòng xác nhận mật khẩu'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Mật khẩu xác nhận không khớp',
    path: ['confirmPassword'],
  });

type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;

const workspaceFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Tên Workspace tối thiểu 2 ký tự')
    .max(50, 'Tên Workspace tối đa 50 ký tự'),
});

type WorkspaceFormValues = z.infer<typeof workspaceFormSchema>;

export function AdminUsersView({ currentAdminId }: AdminUsersViewProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const setActiveWorkspaceId = useAppStore((s) => s.setActiveWorkspaceId);
  const assignableModules = getAssignableModules();
  const allModuleIds = assignableModules.map((m) => m.id);

  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [createSelectedModules, setCreateSelectedModules] =
    useState<string[]>(allModuleIds);

  const [editTarget, setEditTarget] = useState<AdminUserItemDTO | null>(null);
  const [resetPwTarget, setResetPwTarget] = useState<AdminUserItemDTO | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminUserItemDTO | null>(null);

  const [addWsTarget, setAddWsTarget] = useState<AdminUserItemDTO | null>(null);
  const [addWsModules, setAddWsModules] = useState<string[]>(allModuleIds);

  const [editWsTarget, setEditWsTarget] = useState<{
    user: AdminUserItemDTO;
    ws: AdminWorkspaceDTO;
  } | null>(null);
  const [editWsModules, setEditWsModules] = useState<string[]>(allModuleIds);

  const [isPending, startTransition] = useTransition();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-users', search],
    queryFn: async () => {
      const res = await listUsersWithWorkspacesAction({ search, page: 1, limit: 50 });
      if (!res.success) {
        throw new Error(res.error);
      }
      return res.data;
    },
  });

  const createUserForm = useForm<CreateUserFormValues>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      username: '',
      fullName: '',
      password: '',
      workspaceName: 'Personal',
      role: 'user',
    },
  });

  const editUserForm = useForm<EditUserFormValues>({
    resolver: zodResolver(editUserSchema),
    defaultValues: { fullName: '', role: 'user', isActive: true },
  });

  const resetPwForm = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { newPassword: '', confirmPassword: '' },
  });

  const addWsForm = useForm<WorkspaceFormValues>({
    resolver: zodResolver(workspaceFormSchema),
    defaultValues: { name: '' },
  });

  const editWsForm = useForm<WorkspaceFormValues>({
    resolver: zodResolver(workspaceFormSchema),
    defaultValues: { name: '' },
  });

  function toggleModule(
    list: string[],
    setList: (next: string[]) => void,
    moduleId: string,
  ) {
    if (list.includes(moduleId)) {
      setList(list.filter((id) => id !== moduleId));
    } else {
      setList([...list, moduleId]);
    }
  }

  async function refreshAll() {
    await queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    router.refresh();
  }

  function handleOpenWorkspace(workspaceId: string, label: string) {
    setActiveWorkspaceId(workspaceId);
    toast.success(`Đã chuyển sang Workspace "${label}"`);
    router.push('/');
    router.refresh();
  }

  function onCreateUserSubmit(values: CreateUserFormValues) {
    startTransition(async () => {
      const res = await createUserWithWorkspaceAction({
        ...values,
        workspaceIcon: 'briefcase',
        allowedModules: createSelectedModules,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`Đã tạo tài khoản "${res.data.username}" và Workspace!`);
      createUserForm.reset({
        username: '',
        fullName: '',
        password: '',
        workspaceName: 'Personal',
        role: 'user',
      });
      setCreateSelectedModules(allModuleIds);
      setCreateOpen(false);
      await refreshAll();
    });
  }

  function onEditUserSubmit(values: EditUserFormValues) {
    if (!editTarget) return;
    startTransition(async () => {
      const res = await updateUserAction({
        targetUserId: editTarget.id,
        ...values,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`Đã cập nhật tài khoản "${editTarget.username}"!`);
      setEditTarget(null);
      await refreshAll();
    });
  }

  function onResetPasswordSubmit(values: ResetPasswordFormValues) {
    if (!resetPwTarget) return;
    startTransition(async () => {
      const res = await resetUserPasswordAction({
        targetUserId: resetPwTarget.id,
        newPassword: values.newPassword,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`Đã đặt lại mật khẩu cho "${resetPwTarget.username}"!`);
      resetPwForm.reset();
      setResetPwTarget(null);
    });
  }

  function onConfirmDeleteUser() {
    if (!deleteTarget) return;
    startTransition(async () => {
      const res = await deleteUserAction({ targetUserId: deleteTarget.id });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`Đã xóa tài khoản "${deleteTarget.username}"!`);
      setDeleteTarget(null);
      await refreshAll();
    });
  }

  function onAddWorkspaceSubmit(values: WorkspaceFormValues) {
    if (!addWsTarget) return;
    startTransition(async () => {
      const res = await createWorkspaceForUserAction({
        targetUserId: addWsTarget.id,
        name: values.name,
        icon: 'briefcase',
        allowedModules: addWsModules,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`Đã tạo Workspace "${res.data.name}" cho ${addWsTarget.username}!`);
      addWsForm.reset();
      setAddWsTarget(null);
      await refreshAll();
    });
  }

  function onEditWorkspaceSubmit(values: WorkspaceFormValues) {
    if (!editWsTarget) return;
    startTransition(async () => {
      const res = await updateWorkspacePermissionsAction({
        workspaceId: editWsTarget.ws.id,
        name: values.name,
        icon: editWsTarget.ws.icon,
        allowedModules: editWsModules,
      });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`Đã cập nhật quyền Workspace "${res.data.name}"!`);
      setEditWsTarget(null);
      await refreshAll();
    });
  }

  function onDeleteWorkspace() {
    if (!editWsTarget) return;
    startTransition(async () => {
      const res = await deleteWorkspaceAction({ workspaceId: editWsTarget.ws.id });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`Đã xóa Workspace "${editWsTarget.ws.name}"!`);
      setEditWsTarget(null);
      await refreshAll();
    });
  }

  if (isLoading) {
    return <PageSkeleton />;
  }

  if (isError) {
    return (
      <ErrorState
        message={error instanceof Error ? error.message : 'Không thể tải danh sách tài khoản.'}
        onRetry={() => void refetch()}
      />
    );
  }

  const users = data?.items ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Quản trị Tài khoản & Workspaces
            </h1>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Quản lý tài khoản, bật/tắt trạng thái, đặt lại mật khẩu, cấp nhiều Workspaces và phân quyền Module.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setCreateSelectedModules(allModuleIds);
            setCreateOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
        >
          <UserPlus className="h-4 w-4" />
          Tạo User & Workspace
        </button>
      </div>

      <div className="flex items-center gap-3">
        <div className="relative max-w-sm flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tên đăng nhập, email hoặc họ tên..."
            className="w-full rounded-lg border border-input bg-background py-2 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <span className="text-xs text-muted-foreground">
          Tổng: {data?.totalCount ?? 0} tài khoản
        </span>
      </div>

      {users.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Chưa có tài khoản nào phù hợp"
          description="Tạo tài khoản cấp dưới mới kèm Workspace riêng để bắt đầu phân quyền."
          action={
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
            >
              <UserPlus className="h-4 w-4" />
              Tạo User & Workspace
            </button>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Tài khoản</th>
                  <th className="px-4 py-3 font-medium">Trạng thái & Vai trò</th>
                  <th className="px-4 py-3 font-medium">Workspaces & Module</th>
                  <th className="px-4 py-3 text-right font-medium">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {users.map((item) => {
                  const isSelf = item.id === currentAdminId;
                  return (
                    <tr key={item.id} className="hover:bg-accent/30">
                      <td className="px-4 py-3">
                        <div className="font-medium text-foreground">
                          {item.fullName || item.username}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {item.username} · {item.email}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={
                              item.isActive
                                ? 'inline-flex items-center rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-400'
                                : 'inline-flex items-center rounded-full bg-destructive/15 px-2.5 py-0.5 text-xs font-medium text-destructive'
                            }
                          >
                            {item.isActive ? 'Hoạt động' : 'Đã tắt'}
                          </span>
                          <span
                            className={
                              item.role === 'admin'
                                ? 'inline-flex items-center rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-medium text-primary'
                                : 'inline-flex items-center rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground'
                            }
                          >
                            {item.role === 'admin' ? 'Admin' : 'User'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          {item.workspaces.length === 0 ? (
                            <span className="text-xs text-muted-foreground">
                              Chưa có Workspace
                            </span>
                          ) : (
                            item.workspaces.map((ws) => {
                              const modCountLabel =
                                ws.allowedModules === null
                                  ? 'Full'
                                  : `${ws.allowedModules.length} mod`;
                              return (
                                <div
                                  key={ws.id}
                                  className="inline-flex items-center rounded-md border border-border bg-background text-xs font-medium text-foreground"
                                >
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleOpenWorkspace(
                                        ws.id,
                                        `${ws.name} (${item.username})`,
                                      )
                                    }
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 hover:bg-accent"
                                    title="Mở Workspace này"
                                  >
                                    <ModuleIcon
                                      name={ws.icon}
                                      className="h-3.5 w-3.5 text-muted-foreground"
                                    />
                                    <span>{ws.name}</span>
                                    <span className="rounded bg-muted px-1 py-0.2 text-[10px] text-muted-foreground">
                                      {modCountLabel}
                                    </span>
                                    <ArrowUpRight className="h-3 w-3 text-muted-foreground" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      editWsForm.reset({ name: ws.name });
                                      setEditWsModules(
                                        ws.allowedModules ?? allModuleIds,
                                      );
                                      setEditWsTarget({ user: item, ws });
                                    }}
                                    className="border-l border-border px-1.5 py-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                                    title="Cấu hình Workspace & Module"
                                  >
                                    <SlidersHorizontal className="h-3 w-3" />
                                  </button>
                                </div>
                              );
                            })
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              editUserForm.reset({
                                fullName: item.fullName ?? item.username,
                                role: item.role,
                                isActive: item.isActive,
                              });
                              setEditTarget(item);
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-accent"
                            title="Sửa thông tin & bật/tắt"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Sửa
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              resetPwForm.reset({
                                newPassword: '',
                                confirmPassword: '',
                              });
                              setResetPwTarget(item);
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-accent"
                            title="Đặt lại mật khẩu"
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                            Đổi MK
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              addWsForm.reset({ name: '' });
                              setAddWsModules(allModuleIds);
                              setAddWsTarget(item);
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-accent"
                            title="Cấp thêm Workspace"
                          >
                            <FolderPlus className="h-3.5 w-3.5" />
                            + WS
                          </button>

                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => setDeleteTarget(item)}
                            className="inline-flex items-center gap-1 rounded-md border border-destructive/40 px-2 py-1.5 text-xs font-medium text-destructive transition-colors hover:bg-destructive/10 disabled:cursor-not-allowed disabled:opacity-40"
                            title={
                              isSelf
                                ? 'Không thể xóa tài khoản đang đăng nhập'
                                : 'Xóa tài khoản'
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {createOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-user-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="create-user-title" className="text-lg font-semibold text-foreground">
                Tạo tài khoản & Workspace
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={createUserForm.handleSubmit(onCreateUserSubmit)}
              className="mt-4 space-y-4"
              noValidate
            >
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-foreground">
                  Tên đăng nhập (hoặc Email)
                </label>
                <input
                  type="text"
                  placeholder="vd: nhanvien1"
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  {...createUserForm.register('username')}
                />
                {createUserForm.formState.errors.username && (
                  <p className="text-xs text-destructive">
                    {createUserForm.formState.errors.username.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-foreground">
                  Họ và tên
                </label>
                <input
                  type="text"
                  placeholder="vd: Nguyễn Văn A"
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  {...createUserForm.register('fullName')}
                />
                {createUserForm.formState.errors.fullName && (
                  <p className="text-xs text-destructive">
                    {createUserForm.formState.errors.fullName.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-foreground">
                  Mật khẩu (tối thiểu 6 ký tự)
                </label>
                <input
                  type="password"
                  placeholder="••••••"
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  {...createUserForm.register('password')}
                />
                {createUserForm.formState.errors.password && (
                  <p className="text-xs text-destructive">
                    {createUserForm.formState.errors.password.message}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-foreground">
                    Tên Workspace
                  </label>
                  <input
                    type="text"
                    placeholder="Personal"
                    className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    {...createUserForm.register('workspaceName')}
                  />
                  {createUserForm.formState.errors.workspaceName && (
                    <p className="text-xs text-destructive">
                      {createUserForm.formState.errors.workspaceName.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-foreground">
                    Vai trò
                  </label>
                  <select
                    className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    {...createUserForm.register('role')}
                  >
                    <option value="user">User (Cấp dưới)</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-foreground">
                  Module được phép trong Workspace
                </label>
                <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-background/50 p-3">
                  {assignableModules.map((mod) => (
                    <label
                      key={mod.id}
                      className="flex cursor-pointer items-center gap-2 text-xs text-foreground"
                    >
                      <input
                        type="checkbox"
                        checked={createSelectedModules.includes(mod.id)}
                        onChange={() =>
                          toggleModule(
                            createSelectedModules,
                            setCreateSelectedModules,
                            mod.id,
                          )
                        }
                        className="h-3.5 w-3.5 rounded border-input accent-primary"
                      />
                      <span className="truncate">{mod.name}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  disabled={isPending}
                  className="rounded-lg border border-border px-4 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                >
                  {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  Tạo tài khoản
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-user-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="edit-user-title" className="text-lg font-semibold text-foreground">
                Cập nhật tài khoản: {editTarget.username}
              </h2>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={editUserForm.handleSubmit(onEditUserSubmit)}
              className="mt-4 space-y-4"
              noValidate
            >
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-foreground">
                  Họ và tên
                </label>
                <input
                  type="text"
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  {...editUserForm.register('fullName')}
                />
                {editUserForm.formState.errors.fullName && (
                  <p className="text-xs text-destructive">
                    {editUserForm.formState.errors.fullName.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-foreground">
                  Vai trò
                </label>
                <select
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  {...editUserForm.register('role')}
                >
                  <option value="user">User (Cấp dưới)</option>
                  <option value="admin">Admin</option>
                </select>
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-lg border border-border bg-background/50 p-3">
                <div>
                  <div className="text-sm font-medium text-foreground">
                    Trạng thái hoạt động (isActive)
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Tắt để tạm khóa tài khoản và chặn đăng nhập
                  </div>
                </div>
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-input accent-primary"
                  {...editUserForm.register('isActive')}
                />
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  disabled={isPending}
                  className="rounded-lg border border-border px-4 py-2 text-sm text-muted-foreground hover:bg-accent"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                >
                  {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  Lưu thay đổi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {resetPwTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-pw-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="reset-pw-title" className="text-base font-semibold text-foreground">
                Đặt lại mật khẩu: {resetPwTarget.username}
              </h2>
              <button
                type="button"
                onClick={() => setResetPwTarget(null)}
                className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={resetPwForm.handleSubmit(onResetPasswordSubmit)}
              className="mt-4 space-y-4"
              noValidate
            >
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-foreground">
                  Mật khẩu mới (tối thiểu 6 ký tự)
                </label>
                <input
                  type="password"
                  autoFocus
                  placeholder="••••••"
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  {...resetPwForm.register('newPassword')}
                />
                {resetPwForm.formState.errors.newPassword && (
                  <p className="text-xs text-destructive">
                    {resetPwForm.formState.errors.newPassword.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-foreground">
                  Xác nhận mật khẩu mới
                </label>
                <input
                  type="password"
                  placeholder="••••••"
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  {...resetPwForm.register('confirmPassword')}
                />
                {resetPwForm.formState.errors.confirmPassword && (
                  <p className="text-xs text-destructive">
                    {resetPwForm.formState.errors.confirmPassword.message}
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResetPwTarget(null)}
                  disabled={isPending}
                  className="rounded-lg border border-border px-3 py-1.5 text-sm text-muted-foreground hover:bg-accent"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                >
                  {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Cập nhật mật khẩu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-user-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-destructive/40 bg-card p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-destructive/15 text-destructive">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h2 id="delete-user-title" className="text-base font-semibold text-foreground">
                  Xác nhận xóa tài khoản
                </h2>
                <p className="text-sm text-muted-foreground">
                  Bạn có chắc muốn xóa vĩnh viễn tài khoản{' '}
                  <span className="font-semibold text-foreground">
                    {deleteTarget.fullName || deleteTarget.username}
                  </span>{' '}
                  ({deleteTarget.email})?
                </p>
                <p className="text-xs text-destructive">
                  Hành động này sẽ xóa toàn bộ Workspaces ({deleteTarget.workspaces.length}) và dữ liệu KPI / Tài chính thuộc tài khoản này, không thể hoàn tác.
                </p>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={isPending}
                className="rounded-lg border border-border px-4 py-2 text-sm text-muted-foreground hover:bg-accent"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={onConfirmDeleteUser}
                disabled={isPending}
                className="inline-flex items-center gap-2 rounded-lg bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground hover:opacity-90 disabled:opacity-50"
              >
                {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Xác nhận xóa
              </button>
            </div>
          </div>
        </div>
      )}

      {addWsTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-ws-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="add-ws-title" className="text-base font-semibold text-foreground">
                Cấp Workspace mới cho {addWsTarget.username}
              </h2>
              <button
                type="button"
                onClick={() => setAddWsTarget(null)}
                className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={addWsForm.handleSubmit(onAddWorkspaceSubmit)}
              className="mt-4 space-y-4"
              noValidate
            >
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-foreground">
                  Tên Workspace mới
                </label>
                <input
                  type="text"
                  placeholder="vd: Dự án A"
                  autoFocus
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  {...addWsForm.register('name')}
                />
                {addWsForm.formState.errors.name && (
                  <p className="text-xs text-destructive">
                    {addWsForm.formState.errors.name.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-foreground">
                  Module được phép trong Workspace
                </label>
                <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-background/50 p-3">
                  {assignableModules.map((mod) => (
                    <label
                      key={mod.id}
                      className="flex cursor-pointer items-center gap-2 text-xs text-foreground"
                    >
                      <input
                        type="checkbox"
                        checked={addWsModules.includes(mod.id)}
                        onChange={() =>
                          toggleModule(addWsModules, setAddWsModules, mod.id)
                        }
                        className="h-3.5 w-3.5 rounded border-input accent-primary"
                      />
                      <span className="truncate">{mod.name}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAddWsTarget(null)}
                  disabled={isPending}
                  className="rounded-lg border border-border px-3 py-1.5 text-sm text-muted-foreground hover:bg-accent"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                >
                  {isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
                  Tạo Workspace
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editWsTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-ws-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="edit-ws-title" className="text-base font-semibold text-foreground">
                Phân quyền Workspace ({editWsTarget.user.username})
              </h2>
              <button
                type="button"
                onClick={() => setEditWsTarget(null)}
                className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={editWsForm.handleSubmit(onEditWorkspaceSubmit)}
              className="mt-4 space-y-4"
              noValidate
            >
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-foreground">
                  Tên Workspace
                </label>
                <input
                  type="text"
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  {...editWsForm.register('name')}
                />
                {editWsForm.formState.errors.name && (
                  <p className="text-xs text-destructive">
                    {editWsForm.formState.errors.name.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-foreground">
                  Module được phép truy cập
                </label>
                <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-background/50 p-3">
                  {assignableModules.map((mod) => (
                    <label
                      key={mod.id}
                      className="flex cursor-pointer items-center gap-2 text-xs text-foreground"
                    >
                      <input
                        type="checkbox"
                        checked={editWsModules.includes(mod.id)}
                        onChange={() =>
                          toggleModule(editWsModules, setEditWsModules, mod.id)
                        }
                        className="h-3.5 w-3.5 rounded border-input accent-primary"
                      />
                      <span className="truncate">{mod.name}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                {editWsTarget.user.workspaces.length > 1 ? (
                  <button
                    type="button"
                    onClick={onDeleteWorkspace}
                    disabled={isPending}
                    className="inline-flex items-center gap-1 rounded-lg border border-destructive/40 px-3 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/10 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Xóa Workspace
                  </button>
                ) : (
                  <span className="text-[11px] text-muted-foreground">
                    Workspace duy nhất
                  </span>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditWsTarget(null)}
                    disabled={isPending}
                    className="rounded-lg border border-border px-3 py-1.5 text-sm text-muted-foreground hover:bg-accent"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={isPending}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                  >
                    {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Lưu quyền
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
