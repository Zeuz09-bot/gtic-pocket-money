import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { IdleTimerProvider } from '@/components/providers/IdleTimerProvider';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);

  if (!session) redirect('/login');

  const role = session.user.role;
  const name = session.user.name || session.user.email;

  // RBAC: Admin must only access the Admin dashboard
  if (role === 'admin') {
    redirect('/admin/approvals');
  }

  return (
    <DashboardShell userName={name} userRole={role}>
      {/* IdleTimerProvider auto-logs out after 30 min of inactivity */}
      <IdleTimerProvider>
        {children}
      </IdleTimerProvider>
    </DashboardShell>
  );
}
