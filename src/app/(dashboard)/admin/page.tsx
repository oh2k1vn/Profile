import { redirect } from 'next/navigation';
import { getSessionUser } from '@/core/auth/session';
import { AdminUsersView } from '@/core/components/admin/admin-users-view';

export default async function AdminPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect('/login');
  }
  if (user.role !== 'admin') {
    redirect('/');
  }

  return <AdminUsersView currentAdminId={user.id} />;
}
