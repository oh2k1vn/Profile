'use server';

import { asc, count, eq, ilike, or } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { normalizeAccountToEmail } from '@/core/auth/account-utils';
import { getRequiredAdminUser } from '@/core/auth/session';
import { getDb, isDrizzleConfigured } from '@/core/db';
import {
  allowedModulesSchema,
  users,
  workspaces,
  type UserRole,
} from '@/core/db/schema';
import {
  actionError,
  actionSuccess,
  type ActionResult,
} from '@/core/types/action-result';
import { createSupabaseAdminClient } from '@/core/utils/supabase/admin';

const SUPER_ADMIN_EMAIL = 'hiu.2k1.vn@modularhub.local';

const listUsersSchema = z.object({
  search: z.string().trim().optional().default(''),
  page: z.number().int().min(1).optional().default(1),
  limit: z.number().int().min(1).max(50).optional().default(20),
});

const createUserWithWorkspaceSchema = z.object({
  username: z
    .string()
    .trim()
    .min(2, 'Tên đăng nhập tối thiểu 2 ký tự')
    .max(60, 'Tên đăng nhập tối đa 60 ký tự')
    .regex(/^[a-zA-Z0-9._@-]+$/, 'Tên đăng nhập chỉ gồm chữ, số và . _ @ -'),
  fullName: z.string().trim().min(1, 'Vui lòng nhập họ tên').max(80),
  password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự (yêu cầu của Supabase)'),
  workspaceName: z
    .string()
    .trim()
    .min(2, 'Tên Workspace tối thiểu 2 ký tự')
    .max(50, 'Tên Workspace tối đa 50 ký tự'),
  workspaceIcon: z.string().trim().min(1).default('briefcase'),
  role: z.enum(['admin', 'user']).default('user'),
  allowedModules: allowedModulesSchema.optional().default(null),
});

const updateUserSchema = z.object({
  targetUserId: z.string().uuid('User ID không hợp lệ'),
  fullName: z.string().trim().min(1, 'Vui lòng nhập họ tên').max(80),
  role: z.enum(['admin', 'user']),
  isActive: z.boolean(),
});

const resetPasswordSchema = z.object({
  targetUserId: z.string().uuid('User ID không hợp lệ'),
  newPassword: z
    .string()
    .min(6, 'Mật khẩu mới tối thiểu 6 ký tự (yêu cầu của Supabase)'),
});

const deleteUserSchema = z.object({
  targetUserId: z.string().uuid('User ID không hợp lệ'),
});

const createWorkspaceForUserSchema = z.object({
  targetUserId: z.string().uuid('User ID không hợp lệ'),
  name: z
    .string()
    .trim()
    .min(2, 'Tên Workspace tối thiểu 2 ký tự')
    .max(50, 'Tên Workspace tối đa 50 ký tự'),
  icon: z.string().trim().min(1).default('briefcase'),
  allowedModules: allowedModulesSchema.optional().default(null),
});

const updateWorkspacePermissionsSchema = z.object({
  workspaceId: z.string().uuid('Workspace ID không hợp lệ'),
  name: z
    .string()
    .trim()
    .min(2, 'Tên Workspace tối thiểu 2 ký tự')
    .max(50, 'Tên Workspace tối đa 50 ký tự'),
  icon: z.string().trim().min(1).default('briefcase'),
  allowedModules: allowedModulesSchema,
});

const deleteWorkspaceSchema = z.object({
  workspaceId: z.string().uuid('Workspace ID không hợp lệ'),
});

export interface AdminWorkspaceDTO {
  id: string;
  name: string;
  slug: string;
  icon: string;
  isDefault: boolean;
  allowedModules: string[] | null;
}

export interface AdminUserItemDTO {
  id: string;
  email: string;
  username: string;
  fullName: string | null;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  workspaces: AdminWorkspaceDTO[];
}

export interface AdminUsersListResult {
  items: AdminUserItemDTO[];
  totalCount: number;
  page: number;
  limit: number;
}

function toSlug(name: string): string {
  const base = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || 'workspace'}-${suffix}`;
}

function extractUsername(email: string): string {
  return email.endsWith('@modularhub.local')
    ? email.replace(/@modularhub\.local$/, '')
    : email;
}

export async function listUsersWithWorkspacesAction(input?: {
  search?: string;
  page?: number;
  limit?: number;
}): Promise<ActionResult<AdminUsersListResult>> {
  const parsed = listUsersSchema.safeParse(input ?? {});
  if (!parsed.success) {
    return actionError('Tham số tìm kiếm không hợp lệ.');
  }

  try {
    await getRequiredAdminUser();
    const { search, page, limit } = parsed.data;
    const offset = (page - 1) * limit;

    if (isDrizzleConfigured()) {
      const db = getDb();
      const whereClause = search
        ? or(
            ilike(users.email, `%${search}%`),
            ilike(users.fullName, `%${search}%`),
          )
        : undefined;

      const [userRows, countRows, wsRows] = await Promise.all([
        db
          .select()
          .from(users)
          .where(whereClause)
          .orderBy(asc(users.createdAt))
          .limit(limit)
          .offset(offset),
        db.select({ total: count() }).from(users).where(whereClause),
        db.select().from(workspaces).orderBy(asc(workspaces.createdAt)),
      ]);

      const wsByUser = new Map<string, AdminWorkspaceDTO[]>();
      for (const ws of wsRows) {
        const list = wsByUser.get(ws.userId) ?? [];
        list.push({
          id: ws.id,
          name: ws.name,
          slug: ws.slug,
          icon: ws.icon,
          isDefault: ws.isDefault,
          allowedModules: ws.allowedModules ?? null,
        });
        wsByUser.set(ws.userId, list);
      }

      return actionSuccess({
        items: userRows.map((u) => ({
          id: u.id,
          email: u.email,
          username: extractUsername(u.email),
          fullName: u.fullName,
          role: u.role,
          isActive: u.isActive,
          createdAt: u.createdAt.toISOString(),
          workspaces: wsByUser.get(u.id) ?? [],
        })),
        totalCount: countRows[0]?.total ?? 0,
        page,
        limit,
      });
    }

    const adminClient = createSupabaseAdminClient();
    let query = adminClient
      .from('users')
      .select('id, email, full_name, role, is_active, created_at', {
        count: 'exact',
      })
      .order('created_at', { ascending: true })
      .range(offset, offset + limit - 1);

    if (search) {
      query = query.or(`email.ilike.%${search}%,full_name.ilike.%${search}%`);
    }

    const [{ data: userRows, count: totalCount }, { data: wsRows }] =
      await Promise.all([
        query,
        adminClient
          .from('workspaces')
          .select('id, user_id, name, slug, icon, is_default, allowed_modules')
          .order('created_at', { ascending: true }),
      ]);

    const wsByUser = new Map<string, AdminWorkspaceDTO[]>();
    for (const ws of wsRows ?? []) {
      const uid = ws.user_id as string;
      const list = wsByUser.get(uid) ?? [];
      list.push({
        id: ws.id as string,
        name: ws.name as string,
        slug: ws.slug as string,
        icon: ws.icon as string,
        isDefault: ws.is_default as boolean,
        allowedModules: Array.isArray(ws.allowed_modules)
          ? (ws.allowed_modules as string[])
          : null,
      });
      wsByUser.set(uid, list);
    }

    return actionSuccess({
      items: (userRows ?? []).map((u) => ({
        id: u.id as string,
        email: u.email as string,
        username: extractUsername(u.email as string),
        fullName: (u.full_name as string | null) ?? null,
        role: (u.role as UserRole) ?? 'user',
        isActive: u.is_active !== false,
        createdAt: u.created_at as string,
        workspaces: wsByUser.get(u.id as string) ?? [],
      })),
      totalCount: totalCount ?? 0,
      page,
      limit,
    });
  } catch (err) {
    return actionError(
      err instanceof Error ? err.message : 'Không thể tải danh sách tài khoản.',
    );
  }
}

export async function createUserWithWorkspaceAction(
  input: z.infer<typeof createUserWithWorkspaceSchema>,
): Promise<ActionResult<AdminUserItemDTO>> {
  const parsed = createUserWithWorkspaceSchema.safeParse(input);
  if (!parsed.success) {
    return actionError(
      'Dữ liệu tạo tài khoản không hợp lệ.',
      parsed.error.flatten().fieldErrors,
    );
  }

  try {
    const adminUser = await getRequiredAdminUser();
    const data = parsed.data;
    const email = normalizeAccountToEmail(data.username);
    const adminClient = createSupabaseAdminClient();

    const { data: authCreated, error: authError } =
      await adminClient.auth.admin.createUser({
        email,
        password: data.password,
        email_confirm: true,
        user_metadata: {
          full_name: data.fullName,
          role: data.role,
        },
      });

    if (authError || !authCreated.user) {
      return actionError(
        authError?.message ?? 'Không thể tạo tài khoản trên Supabase Auth.',
      );
    }

    const newUserId = authCreated.user.id;
    const slug = toSlug(data.workspaceName);

    try {
      if (isDrizzleConfigured()) {
        const db = getDb();
        const [insertedUser] = await db
          .insert(users)
          .values({
            id: newUserId,
            email,
            fullName: data.fullName,
            role: data.role,
            isActive: true,
            createdBy: adminUser.id,
          })
          .returning();

        const [insertedWs] = await db
          .insert(workspaces)
          .values({
            userId: newUserId,
            name: data.workspaceName,
            slug,
            icon: data.workspaceIcon,
            isDefault: true,
            allowedModules: data.allowedModules,
          })
          .returning();

        revalidatePath('/admin');
        revalidatePath('/');
        return actionSuccess({
          id: newUserId,
          email,
          username: extractUsername(email),
          fullName: insertedUser?.fullName ?? data.fullName,
          role: data.role,
          isActive: true,
          createdAt: (insertedUser?.createdAt ?? new Date()).toISOString(),
          workspaces: insertedWs
            ? [
                {
                  id: insertedWs.id,
                  name: insertedWs.name,
                  slug: insertedWs.slug,
                  icon: insertedWs.icon,
                  isDefault: insertedWs.isDefault,
                  allowedModules: insertedWs.allowedModules ?? null,
                },
              ]
            : [],
        });
      }

      const { error: userInsertError } = await adminClient.from('users').insert({
        id: newUserId,
        email,
        full_name: data.fullName,
        role: data.role,
        is_active: true,
        created_by: adminUser.id,
      });

      if (userInsertError) {
        throw new Error(userInsertError.message);
      }

      const { data: wsInserted, error: wsError } = await adminClient
        .from('workspaces')
        .insert({
          user_id: newUserId,
          name: data.workspaceName,
          slug,
          icon: data.workspaceIcon,
          is_default: true,
          allowed_modules: data.allowedModules,
        })
        .select('id, name, slug, icon, is_default, allowed_modules')
        .single();

      if (wsError || !wsInserted) {
        throw new Error(wsError?.message ?? 'Không thể tạo Workspace cho user.');
      }

      revalidatePath('/admin');
      revalidatePath('/');
      return actionSuccess({
        id: newUserId,
        email,
        username: extractUsername(email),
        fullName: data.fullName,
        role: data.role,
        isActive: true,
        createdAt: new Date().toISOString(),
        workspaces: [
          {
            id: wsInserted.id as string,
            name: wsInserted.name as string,
            slug: wsInserted.slug as string,
            icon: wsInserted.icon as string,
            isDefault: wsInserted.is_default as boolean,
            allowedModules: Array.isArray(wsInserted.allowed_modules)
              ? (wsInserted.allowed_modules as string[])
              : null,
          },
        ],
      });
    } catch (dbErr) {
      await adminClient.auth.admin.deleteUser(newUserId);
      return actionError(
        dbErr instanceof Error
          ? dbErr.message
          : 'Lỗi lưu dữ liệu user/workspace, đã hoàn tác tài khoản Auth.',
      );
    }
  } catch (err) {
    return actionError(
      err instanceof Error ? err.message : 'Đã xảy ra lỗi khi tạo tài khoản.',
    );
  }
}

export async function updateUserAction(
  input: z.infer<typeof updateUserSchema>,
): Promise<ActionResult<{ id: string }>> {
  const parsed = updateUserSchema.safeParse(input);
  if (!parsed.success) {
    return actionError(
      'Dữ liệu cập nhật tài khoản không hợp lệ.',
      parsed.error.flatten().fieldErrors,
    );
  }

  try {
    const adminUser = await getRequiredAdminUser();
    const { targetUserId, fullName, role, isActive } = parsed.data;

    if (targetUserId === adminUser.id && !isActive) {
      return actionError('Không thể tự vô hiệu hóa tài khoản đang đăng nhập.');
    }

    const adminClient = createSupabaseAdminClient();
    const { data: authUser } = await adminClient.auth.admin.getUserById(targetUserId);
    if (
      authUser?.user?.email?.toLowerCase() === SUPER_ADMIN_EMAIL &&
      (!isActive || role !== 'admin')
    ) {
      return actionError('Không thể hạ quyền hoặc tắt tài khoản quản trị gốc.');
    }

    const { error: authErr } = await adminClient.auth.admin.updateUserById(
      targetUserId,
      {
        ban_duration: isActive ? 'none' : '876000h',
        user_metadata: {
          ...(authUser?.user?.user_metadata ?? {}),
          full_name: fullName,
          role,
        },
      },
    );

    if (authErr) {
      return actionError(authErr.message);
    }

    if (isDrizzleConfigured()) {
      const db = getDb();
      await db
        .update(users)
        .set({
          fullName,
          role,
          isActive,
          updatedAt: new Date(),
        })
        .where(eq(users.id, targetUserId));
    } else {
      await adminClient
        .from('users')
        .update({
          full_name: fullName,
          role,
          is_active: isActive,
          updated_at: new Date().toISOString(),
        })
        .eq('id', targetUserId);
    }

    revalidatePath('/admin');
    revalidatePath('/');
    return actionSuccess({ id: targetUserId });
  } catch (err) {
    return actionError(
      err instanceof Error ? err.message : 'Không thể cập nhật tài khoản.',
    );
  }
}

export async function resetUserPasswordAction(
  input: z.infer<typeof resetPasswordSchema>,
): Promise<ActionResult<{ id: string }>> {
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return actionError(
      'Mật khẩu mới không hợp lệ.',
      parsed.error.flatten().fieldErrors,
    );
  }

  try {
    await getRequiredAdminUser();
    const { targetUserId, newPassword } = parsed.data;
    const adminClient = createSupabaseAdminClient();

    const { error } = await adminClient.auth.admin.updateUserById(targetUserId, {
      password: newPassword,
    });

    if (error) {
      return actionError(error.message);
    }

    return actionSuccess({ id: targetUserId });
  } catch (err) {
    return actionError(
      err instanceof Error ? err.message : 'Không thể đặt lại mật khẩu.',
    );
  }
}

export async function deleteUserAction(
  input: z.infer<typeof deleteUserSchema>,
): Promise<ActionResult<{ id: string }>> {
  const parsed = deleteUserSchema.safeParse(input);
  if (!parsed.success) {
    return actionError('User ID không hợp lệ.');
  }

  try {
    const adminUser = await getRequiredAdminUser();
    const { targetUserId } = parsed.data;

    if (targetUserId === adminUser.id) {
      return actionError('Không thể tự xóa tài khoản đang đăng nhập.');
    }

    const adminClient = createSupabaseAdminClient();
    const { data: authUser } = await adminClient.auth.admin.getUserById(targetUserId);
    if (authUser?.user?.email?.toLowerCase() === SUPER_ADMIN_EMAIL) {
      return actionError('Không thể xóa tài khoản quản trị gốc.');
    }

    const { error: authDeleteErr } = await adminClient.auth.admin.deleteUser(
      targetUserId,
    );
    if (authDeleteErr) {
      return actionError(authDeleteErr.message);
    }

    if (isDrizzleConfigured()) {
      const db = getDb();
      await db.delete(users).where(eq(users.id, targetUserId));
    } else {
      await adminClient.from('users').delete().eq('id', targetUserId);
    }

    revalidatePath('/admin');
    revalidatePath('/');
    return actionSuccess({ id: targetUserId });
  } catch (err) {
    return actionError(
      err instanceof Error ? err.message : 'Không thể xóa tài khoản.',
    );
  }
}

export async function createWorkspaceForUserAction(
  input: z.infer<typeof createWorkspaceForUserSchema>,
): Promise<ActionResult<AdminWorkspaceDTO>> {
  const parsed = createWorkspaceForUserSchema.safeParse(input);
  if (!parsed.success) {
    return actionError(
      'Dữ liệu Workspace không hợp lệ.',
      parsed.error.flatten().fieldErrors,
    );
  }

  try {
    await getRequiredAdminUser();
    const { targetUserId, name, icon, allowedModules } = parsed.data;
    const slug = toSlug(name);

    if (isDrizzleConfigured()) {
      const db = getDb();
      const [existingUser] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.id, targetUserId))
        .limit(1);

      if (!existingUser) {
        return actionError('Không tìm thấy tài khoản.');
      }

      const existingWs = await db
        .select({ id: workspaces.id })
        .from(workspaces)
        .where(eq(workspaces.userId, targetUserId))
        .limit(1);

      const [created] = await db
        .insert(workspaces)
        .values({
          userId: targetUserId,
          name,
          slug,
          icon,
          isDefault: existingWs.length === 0,
          allowedModules,
        })
        .returning();

      if (!created) {
        return actionError('Không thể tạo Workspace mới.');
      }

      revalidatePath('/admin');
      revalidatePath('/');
      return actionSuccess({
        id: created.id,
        name: created.name,
        slug: created.slug,
        icon: created.icon,
        isDefault: created.isDefault,
        allowedModules: created.allowedModules ?? null,
      });
    }

    const adminClient = createSupabaseAdminClient();
    const { data: existingWs } = await adminClient
      .from('workspaces')
      .select('id')
      .eq('user_id', targetUserId)
      .limit(1);

    const { data: created, error } = await adminClient
      .from('workspaces')
      .insert({
        user_id: targetUserId,
        name,
        slug,
        icon,
        is_default: !existingWs || existingWs.length === 0,
        allowed_modules: allowedModules,
      })
      .select('id, name, slug, icon, is_default, allowed_modules')
      .single();

    if (error || !created) {
      return actionError(error?.message ?? 'Không thể tạo Workspace mới.');
    }

    revalidatePath('/admin');
    revalidatePath('/');
    return actionSuccess({
      id: created.id as string,
      name: created.name as string,
      slug: created.slug as string,
      icon: created.icon as string,
      isDefault: created.is_default as boolean,
      allowedModules: Array.isArray(created.allowed_modules)
        ? (created.allowed_modules as string[])
        : null,
    });
  } catch (err) {
    return actionError(
      err instanceof Error ? err.message : 'Đã xảy ra lỗi khi tạo Workspace.',
    );
  }
}

export async function updateWorkspacePermissionsAction(
  input: z.infer<typeof updateWorkspacePermissionsSchema>,
): Promise<ActionResult<AdminWorkspaceDTO>> {
  const parsed = updateWorkspacePermissionsSchema.safeParse(input);
  if (!parsed.success) {
    return actionError(
      'Dữ liệu cập nhật Workspace không hợp lệ.',
      parsed.error.flatten().fieldErrors,
    );
  }

  try {
    await getRequiredAdminUser();
    const { workspaceId, name, icon, allowedModules } = parsed.data;

    if (isDrizzleConfigured()) {
      const db = getDb();
      const [updated] = await db
        .update(workspaces)
        .set({
          name,
          icon,
          allowedModules,
          updatedAt: new Date(),
        })
        .where(eq(workspaces.id, workspaceId))
        .returning();

      if (!updated) {
        return actionError('Không tìm thấy Workspace.');
      }

      revalidatePath('/admin');
      revalidatePath('/');
      return actionSuccess({
        id: updated.id,
        name: updated.name,
        slug: updated.slug,
        icon: updated.icon,
        isDefault: updated.isDefault,
        allowedModules: updated.allowedModules ?? null,
      });
    }

    const adminClient = createSupabaseAdminClient();
    const { data: updated, error } = await adminClient
      .from('workspaces')
      .update({
        name,
        icon,
        allowed_modules: allowedModules,
        updated_at: new Date().toISOString(),
      })
      .eq('id', workspaceId)
      .select('id, name, slug, icon, is_default, allowed_modules')
      .single();

    if (error || !updated) {
      return actionError(error?.message ?? 'Không thể cập nhật Workspace.');
    }

    revalidatePath('/admin');
    revalidatePath('/');
    return actionSuccess({
      id: updated.id as string,
      name: updated.name as string,
      slug: updated.slug as string,
      icon: updated.icon as string,
      isDefault: updated.is_default as boolean,
      allowedModules: Array.isArray(updated.allowed_modules)
        ? (updated.allowed_modules as string[])
        : null,
    });
  } catch (err) {
    return actionError(
      err instanceof Error ? err.message : 'Không thể cập nhật Workspace.',
    );
  }
}

export async function deleteWorkspaceAction(
  input: z.infer<typeof deleteWorkspaceSchema>,
): Promise<ActionResult<{ id: string }>> {
  const parsed = deleteWorkspaceSchema.safeParse(input);
  if (!parsed.success) {
    return actionError('Workspace ID không hợp lệ.');
  }

  try {
    await getRequiredAdminUser();
    const { workspaceId } = parsed.data;

    if (isDrizzleConfigured()) {
      const db = getDb();
      const [ws] = await db
        .select({ id: workspaces.id, userId: workspaces.userId, isDefault: workspaces.isDefault })
        .from(workspaces)
        .where(eq(workspaces.id, workspaceId))
        .limit(1);

      if (!ws) {
        return actionError('Không tìm thấy Workspace.');
      }

      const userWorkspaces = await db
        .select({ id: workspaces.id })
        .from(workspaces)
        .where(eq(workspaces.userId, ws.userId));

      if (userWorkspaces.length <= 1) {
        return actionError('Mỗi tài khoản phải có ít nhất 1 Workspace.');
      }

      await db.delete(workspaces).where(eq(workspaces.id, workspaceId));
    } else {
      const adminClient = createSupabaseAdminClient();
      const { data: ws } = await adminClient
        .from('workspaces')
        .select('id, user_id')
        .eq('id', workspaceId)
        .maybeSingle();

      if (!ws) {
        return actionError('Không tìm thấy Workspace.');
      }

      const { data: userWs } = await adminClient
        .from('workspaces')
        .select('id')
        .eq('user_id', ws.user_id as string);

      if (!userWs || userWs.length <= 1) {
        return actionError('Mỗi tài khoản phải có ít nhất 1 Workspace.');
      }

      await adminClient.from('workspaces').delete().eq('id', workspaceId);
    }

    revalidatePath('/admin');
    revalidatePath('/');
    return actionSuccess({ id: workspaceId });
  } catch (err) {
    return actionError(
      err instanceof Error ? err.message : 'Không thể xóa Workspace.',
    );
  }
}
