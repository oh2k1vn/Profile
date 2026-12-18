'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Loader2, Save, User } from 'lucide-react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { updateProfileAction } from '@/core/actions/account-actions';
import type { SessionUser } from '@/core/auth/session';

interface ProfileFormProps {
  user: SessionUser;
}

const profileSchema = z.object({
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

type ProfileValues = z.infer<typeof profileSchema>;

export function ProfileForm({ user }: ProfileFormProps) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      fullName: user.fullName ?? '',
      avatarUrl: user.avatarUrl ?? '',
    },
  });

  const watchedAvatar = useWatch({ control, name: 'avatarUrl' });
  const isValidAvatarPreview = /^https?:\/\/.+/i.test(watchedAvatar ?? '');

  function onSubmit(values: ProfileValues) {
    setServerError(null);
    setSuccessMessage(null);

    startTransition(async () => {
      const result = await updateProfileAction(values);
      if (!result.success) {
        setServerError(result.error);
        toast.error(result.error);
        return;
      }
      setSuccessMessage('Đã cập nhật thông tin tài khoản.');
      toast.success('Đã cập nhật thông tin tài khoản!');
      router.refresh();
    });
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-6">
      <div className="mb-5 flex items-center gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-secondary text-secondary-foreground">
          {isValidAvatarPreview ? (
            <Image
              src={watchedAvatar}
              alt="Ảnh đại diện"
              width={48}
              height={48}
              unoptimized
              className="h-12 w-12 object-cover"
            />
          ) : (
            <User className="h-5 w-5" />
          )}
        </div>
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-foreground">
            Thông tin cá nhân
          </h2>
          <p className="truncate text-xs text-muted-foreground">
            Đồng bộ trực tiếp với Supabase Auth &amp; bảng users
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <label
            htmlFor="account-email"
            className="block text-sm font-medium text-foreground"
          >
            Tài khoản / Email
          </label>
          <input
            id="account-email"
            type="text"
            value={user.email}
            disabled
            readOnly
            className="w-full cursor-not-allowed rounded-md border border-border bg-muted px-3 py-2 text-sm text-muted-foreground"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="fullName"
            className="block text-sm font-medium text-foreground"
          >
            Họ và tên
          </label>
          <input
            id="fullName"
            type="text"
            placeholder="Nhập họ và tên..."
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            {...register('fullName')}
          />
          {errors.fullName && (
            <p className="text-xs text-destructive">
              {errors.fullName.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="avatarUrl"
            className="block text-sm font-medium text-foreground"
          >
            URL ảnh đại diện (tùy chọn)
          </label>
          <input
            id="avatarUrl"
            type="url"
            placeholder="https://example.com/avatar.png"
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            {...register('avatarUrl')}
          />
          {errors.avatarUrl && (
            <p className="text-xs text-destructive">
              {errors.avatarUrl.message}
            </p>
          )}
        </div>

        {serverError && (
          <div
            role="alert"
            className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
          >
            {serverError}
          </div>
        )}

        {successMessage && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-md border border-border bg-secondary px-3 py-2 text-xs text-secondary-foreground"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Lưu thay đổi
        </button>
      </form>
    </section>
  );
}
