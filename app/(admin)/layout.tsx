import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { AdminDashboardShell } from '@/components/admin/AdminDashboardShell';
import { IdleTimerProvider } from '@/components/providers/IdleTimerProvider';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);

  if (!session) redirect('/login');

  const role = session.user.role;
  const name = session.user.name || session.user.email;

  // RBAC: Only admin can access the admin dashboard
  if (role !== 'admin') {
    redirect('/');
  }

  return (
    <AdminDashboardShell userName={name} userRole={role}>
      <IdleTimerProvider>
        {children}
      </IdleTimerProvider>
    </AdminDashboardShell>
  );
}
