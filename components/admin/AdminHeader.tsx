'use client';

import { usePathname } from 'next/navigation';
import { signOut } from 'next-auth/react';
import { Menu, LogOut } from 'lucide-react';

interface AdminHeaderProps {
  userName: string;
  userRole: string;
  onMenuToggle: () => void;
}

const PAGE_META: Record<string, { title: string; subtitle: string }> = {
  '/admin/approvals': {
    title: 'Admin Dashboard',
    subtitle: 'Review staff-submitted credits before they reflect in student balances, manage access, and oversee approval controls.',
  },
  '/admin/staff': {
    title: 'Staff & Managers',
    subtitle: 'Manage system access, roles, and review recent activity for all school finance staff.',
  },
  '/admin/students': {
    title: 'Student Accounts',
    subtitle: 'Monitor all student wallet balances, manage statuses, and review transaction histories.',
  },
  '/admin/audit': {
    title: 'Audit Trail',
    subtitle: 'Track all system activities, approvals, rejections, and administrative actions.',
  },
  '/admin/settings': {
    title: 'Admin Settings',
    subtitle: 'Configure approval workflows, limits, and system preferences.',
  },
};

export function AdminHeader({ userName, userRole: _userRole, onMenuToggle }: AdminHeaderProps) {
  const pathname = usePathname();
  const meta = PAGE_META[pathname] || PAGE_META['/admin/approvals'];

  const handleLogout = async () => {
    try {
      await signOut({ callbackUrl: '/login', redirect: true });
    } catch {
      // ignore
    }
  };

  // Get initials for avatar fallback
  const initials = userName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <header className="admin-header-bar glass-panel">
      <div className="flex items-center gap-4 min-w-0">
        {/* Mobile menu toggle */}
        <button
          onClick={onMenuToggle}
          className="md:hidden p-2 -ml-2 text-[#94a3b8] hover:text-white hover:bg-white/10 rounded-lg transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <h1 className="text-[22px] font-semibold tracking-tight text-white truncate">
            {meta.title}
          </h1>
          <p className="text-[13px] text-[#94a3b8] mt-1.5 truncate max-w-[760px]">
            {meta.subtitle}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-4 flex-shrink-0">
        {/* Logout button */}
        <button
          onClick={handleLogout}
          className="p-2 text-[#94a3b8] hover:text-white hover:bg-white/10 rounded-lg transition-colors"
          title="Logout"
        >
          <LogOut className="w-5 h-5" />
        </button>
        {/* Avatar */}
        <div className="pl-5 border-l border-white/8 flex items-center">
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#9d2235] to-[#103867] flex items-center justify-center text-white text-sm font-semibold">
            {initials}
          </div>
        </div>
      </div>
    </header>
  );
}
