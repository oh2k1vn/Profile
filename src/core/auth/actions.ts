'use server';

import { eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { normalizeAccountToEmail } from '@/core/auth/account-utils';
import { getDb, isDrizzleConfigured } from '@/core/db';
import { users } from '@/core/db/schema';
import {
  actionError,
  actionSuccess,
  type ActionResult,
} from '@/core/types/action-result';
import { createSupabaseServerClient } from '@/core/utils/supabase/server';

const loginSchema = z.object({
  username: z.string().trim().min(1, 'Vui lòng nhập tài khoản'),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
});

export type LoginInput = z.infer<typeof loginSchema>;

export async function signInAction(
  input: LoginInput,
): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return actionError(
      'Thông tin đăng nhập không hợp lệ.',
      parsed.error.flatten().fieldErrors,
    );
  }

  try {
    const supabase = await createSupabaseServerClient();
    const email = normalizeAccountToEmail(parsed.data.username);

    const { data: signInData, error } = await supabase.auth.signInWithPassword({
      email,
      password: parsed.data.password,
    });

    if (error || !signInData.user) {
      return actionError('Tài khoản hoặc mật khẩu không chính xác.');
    }

    let isActive = true;
    if (isDrizzleConfigured()) {
      try {
        const db = getDb();
        const [row] = await db
          .select({ isActive: users.isActive })
          .from(users)
          .where(eq(users.id, signInData.user.id))
          .limit(1);
        if (row) {
          isActive = row.isActive;
        }
      } catch {
        // Ignore and check via Supabase below
      }
    } else {
      const { data: row } = await supabase
        .from('users')
        .select('is_active')
        .eq('id', signInData.user.id)
        .maybeSingle();
      if (row && row.is_active === false) {
        isActive = false;
      }
    }

    if (!isActive) {
      await supabase.auth.signOut();
      return actionError(
        'Tài khoản đã bị vô hiệu hóa. Vui lòng liên hệ quản trị viên.',
      );
    }

    return actionSuccess({ redirectTo: '/' });
  } catch {
    return actionError('Không thể kết nối đến hệ thống xác thực.');
  }
}

export async function signOutAction(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect('/login');
}
