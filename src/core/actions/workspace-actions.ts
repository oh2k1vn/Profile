'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getRequiredAdminUser } from '@/core/auth/session';
import { getDb, isDrizzleConfigured } from '@/core/db';
import { workspaces, type WorkspaceRow } from '@/core/db/schema';
import {
  actionError,
  actionSuccess,
  type ActionResult,
} from '@/core/types/action-result';
import { createSupabaseServerClient } from '@/core/utils/supabase/server';

const createWorkspaceSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Tên workspace tối thiểu 2 ký tự')
    .max(50, 'Tên workspace tối đa 50 ký tự'),
  icon: z.string().trim().min(1).default('briefcase'),
});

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

async function createWorkspaceViaSupabase(
  userId: string,
  name: string,
  slug: string,
  icon: string,
): Promise<WorkspaceRow | null> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from('workspaces')
    .insert({
      user_id: userId,
      name,
      slug,
      icon,
      is_default: false,
    })
    .select('id, user_id, name, slug, icon, is_default, allowed_modules, created_at, updated_at')
    .single();

  if (!data) {
    return null;
  }

  return {
    id: data.id as string,
    userId: data.user_id as string,
    name: data.name as string,
    slug: data.slug as string,
    icon: data.icon as string,
    isDefault: data.is_default as boolean,
    allowedModules: Array.isArray(data.allowed_modules)
      ? (data.allowed_modules as string[])
      : null,
    createdAt: new Date(data.created_at as string),
    updatedAt: new Date(data.updated_at as string),
  };
}

export async function createWorkspaceAction(
  input: z.infer<typeof createWorkspaceSchema>,
): Promise<ActionResult<WorkspaceRow>> {
  const parsed = createWorkspaceSchema.safeParse(input);
  if (!parsed.success) {
    return actionError(
      'Dữ liệu workspace không hợp lệ.',
      parsed.error.flatten().fieldErrors,
    );
  }

  try {
    const user = await getRequiredAdminUser();
    const slug = toSlug(parsed.data.name);

    if (!isDrizzleConfigured()) {
      const created = await createWorkspaceViaSupabase(
        user.id,
        parsed.data.name,
        slug,
        parsed.data.icon,
      );
      if (!created) {
        return actionError('Không thể tạo workspace mới.');
      }
      revalidatePath('/');
      return actionSuccess(created);
    }

    try {
      const db = getDb();
      const [created] = await db
        .insert(workspaces)
        .values({
          userId: user.id,
          name: parsed.data.name,
          slug,
          icon: parsed.data.icon,
          isDefault: false,
        })
        .returning();

      if (!created) {
        return actionError('Không thể tạo workspace mới.');
      }

      revalidatePath('/');
      return actionSuccess(created);
    } catch {
      const created = await createWorkspaceViaSupabase(
        user.id,
        parsed.data.name,
        slug,
        parsed.data.icon,
      );
      if (!created) {
        return actionError('Không thể tạo workspace mới.');
      }
      revalidatePath('/');
      return actionSuccess(created);
    }
  } catch {
    return actionError('Đã xảy ra lỗi khi tạo workspace.');
  }
}
