import { redirect } from 'next/navigation';
import { getSession, getDashboardPathForRole } from '@/lib/auth';
import { DashboardShell } from '@/components/layout/DashboardShell';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session) redirect('/login');
  if (session.role !== 'SUPER_ADMIN') {
    redirect(getDashboardPathForRole(session.role));
  }

  return (
    <DashboardShell
      user={{ name: session.name, email: session.email, role: session.role }}
    >
      {children}
    </DashboardShell>
  );
}
