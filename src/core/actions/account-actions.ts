'use server';

import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getRequiredSessionUser } from '@/core/auth/session';
import { getDb, isDrizzleConfigured } from '@/core/db';
import { users } from '@/core/db/schema';
import {
  actionError,
  actionSuccess,
  type ActionResult,
} from '@/core/types/action-result';
import { createSupabaseServerClient } from '@/core/utils/supabase/server';

const updateProfileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Họ và tên tối thiểu 2 ký tự')
    .max(80, 'Họ và tên tối đa 80 ký tự'),
  avatarUrl: z
    .string()
    .trim()
    .refine(
      (val) => val === '' || /^https?:\/\/.+/i.test(val),
      'URL ảnh đại diện phải bắt đầu bằng http:// hoặc https://',
    ),
});

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Vui lòng nhập mật khẩu hiện tại'),
    newPassword: z.string().min(6, 'Mật khẩu mới tối thiểu 6 ký tự'),
    confirmPassword: z.string().min(1, 'Vui lòng xác nhận mật khẩu mới'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Mật khẩu xác nhận không khớp',
    path: ['confirmPassword'],
  });

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

async function syncUserRowViaSupabase(
  userId: string,
  fullName: string,
  avatarUrl: string | null,
): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from('users')
    .update({
      full_name: fullName,
      avatar_url: avatarUrl,
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId);

  return !error;
}

export async function updateProfileAction(
  input: UpdateProfileInput,
): Promise<ActionResult<{ fullName: string; avatarUrl: string | null }>> {
  const parsed = updateProfileSchema.safeParse(input);
  if (!parsed.success) {
    return actionError(
      'Thông tin hồ sơ không hợp lệ.',
      parsed.error.flatten().fieldErrors,
    );
  }

  try {
    const user = await getRequiredSessionUser();
    const supabase = await createSupabaseServerClient();
    const normalizedAvatar =
      parsed.data.avatarUrl === '' ? null : parsed.data.avatarUrl;

    const { error: authError } = await supabase.auth.updateUser({
      data: {
        full_name: parsed.data.fullName,
        avatar_url: normalizedAvatar,
      },
    });

    if (authError) {
      return actionError(authError.message);
    }

    if (isDrizzleConfigured()) {
      try {
        const db = getDb();
        await db
          .update(users)
          .set({
            fullName: parsed.data.fullName,
            avatarUrl: normalizedAvatar,
            updatedAt: new Date(),
          })
          .where(eq(users.id, user.id));
      } catch {
        await syncUserRowViaSupabase(
          user.id,
          parsed.data.fullName,
          normalizedAvatar,
        );
      }
    } else {
      await syncUserRowViaSupabase(
        user.id,
        parsed.data.fullName,
        normalizedAvatar,
      );
    }

    revalidatePath('/');
    revalidatePath('/account');

    return actionSuccess({
      fullName: parsed.data.fullName,
      avatarUrl: normalizedAvatar,
    });
  } catch {
    return actionError('Không thể cập nhật thông tin tài khoản.');
  }
}

export async function changePasswordAction(
  input: ChangePasswordInput,
): Promise<ActionResult<{ message: string }>> {
  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) {
    return actionError(
      'Thông tin mật khẩu không hợp lệ.',
      parsed.error.flatten().fieldErrors,
    );
  }

  try {
    const user = await getRequiredSessionUser();
    const supabase = await createSupabaseServerClient();

    const { error: verifyError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: parsed.data.currentPassword,
    });

    if (verifyError) {
      return actionError('Mật khẩu hiện tại không chính xác.');
    }

    const { error: updateError } = await supabase.auth.updateUser({
      password: parsed.data.newPassword,
    });

    if (updateError) {
      return actionError(updateError.message);
    }

    return actionSuccess({
      message: 'Đổi mật khẩu thành công.',
    });
  } catch {
    return actionError('Không thể đổi mật khẩu lúc này.');
  }
}
