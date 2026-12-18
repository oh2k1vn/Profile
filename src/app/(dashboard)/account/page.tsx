import { redirect } from 'next/navigation';
import { getSessionUser } from '@/core/auth/session';
import { PasswordForm } from '@/core/components/account/password-form';
import { ProfileForm } from '@/core/components/account/profile-form';

export default async function AccountPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect('/login');
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Quản lý tài khoản
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Cập nhật thông tin hồ sơ cá nhân và bảo mật mật khẩu đăng nhập.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <ProfileForm user={user} />
        <PasswordForm />
      </div>
    </div>
  );
}
