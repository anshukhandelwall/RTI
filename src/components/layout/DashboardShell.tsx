'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import {
  FileText,
  LogOut,
  Menu,
  X,
  LayoutDashboard,
  FilePlus2,
  FolderOpen,
  Bell,
  UserCircle,
  ClipboardCheck,
  Building2,
  Users,
  ShieldCheck,
  BarChart3,
  Search,
  FileSpreadsheet,
  History,
  Activity,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { UserRole } from '@/models/User';

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ROLE_NAV: Record<UserRole, NavItem[]> = {
  CITIZEN: [
    { href: '/citizen/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/citizen/submit', label: 'Submit RTI', icon: FilePlus2 },
    { href: '/citizen/applications', label: 'My Applications', icon: FolderOpen },
    { href: '/citizen/track', label: 'Track RTI', icon: Search },
    { href: '/citizen/notifications', label: 'Notifications', icon: Bell },
    { href: '/citizen/profile', label: 'Profile', icon: UserCircle },
  ],
  OFFICER: [
    { href: '/officer/dashboard', label: 'Dashboard', icon: ClipboardCheck },
    { href: '/officer/applications', label: 'Review Queue', icon: FolderOpen },
    { href: '/officer/notifications', label: 'Notifications', icon: Bell },
  ],
  SUPER_ADMIN: [
    { href: '/admin/dashboard', label: 'Overview', icon: BarChart3 },
    { href: '/admin/applications', label: 'RTI Management', icon: FolderOpen },
    { href: '/admin/departments', label: 'Departments', icon: Building2 },
    { href: '/admin/officers', label: 'Officers', icon: ShieldCheck },
    { href: '/admin/users', label: 'Users', icon: Users },
    { href: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
    { href: '/admin/reports', label: 'Reports & Export', icon: FileSpreadsheet },
    { href: '/admin/audit-logs', label: 'Audit Logs', icon: History },
    { href: '/admin/health', label: 'System Health', icon: Activity },
    { href: '/admin/notifications', label: 'Notifications', icon: Bell },
  ],
};

const ROLE_BADGE_LABEL: Record<UserRole, string> = {
  CITIZEN: 'Citizen Portal',
  OFFICER: 'Officer Portal',
  SUPER_ADMIN: 'Super Admin',
};

interface DashboardShellProps {
  user: {
    name: string;
    email: string;
    role: UserRole;
  };
  children: React.ReactNode;
}

export function DashboardShell({ user, children }: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const navItems = ROLE_NAV[user.role] || [];

  async function handleLogout() {
    setLoggingOut(true);
    try {
      const res = await fetch('/api/auth/logout', { method: 'POST' });
      if (res.ok) {
        toast.success('Signed out successfully');
        router.push('/login');
        router.refresh();
      } else {
        toast.error('Failed to sign out');
      }
    } catch {
      toast.error('Network error while signing out');
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="min-h-screen flex bg-[#F8FAFC]">
      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:static lg:flex lg:translate-x-0',
          sidebarOpen ? 'flex translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#12345A]">
              <FileText className="h-4 w-4 text-[#F59E0B]" />
            </div>
            <span className="font-bold text-[#12345A]">RTI Responder</span>
          </Link>
          <button
            type="button"
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-4 py-3 border-b border-slate-100">
          <Badge variant="secondary" className="w-full justify-center py-1">
            {ROLE_BADGE_LABEL[user.role]}
          </Badge>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  active
                    ? 'bg-[#12345A] text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4">
          <div className="mb-3">
            <p className="truncate text-sm font-semibold text-slate-900">
              {user.name}
            </p>
            <p className="truncate text-xs text-slate-500">{user.email}</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="w-full justify-start text-red-600 hover:bg-red-50 hover:text-red-700 border-red-200"
            onClick={handleLogout}
            disabled={loggingOut}
          >
            <LogOut className="h-4 w-4" />
            {loggingOut ? 'Signing out...' : 'Sign Out'}
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-xs font-medium text-slate-500 hidden sm:inline">
              Demonstration Portal &bull; Role-Protected Workspace
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant="outline">{user.role}</Badge>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
