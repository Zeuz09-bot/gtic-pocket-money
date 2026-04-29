'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { X } from 'lucide-react';
import {
  ShieldCheck,
  ShieldEllipsis,
  Stamp,
  UsersRound,
  History,
  Settings,
} from 'lucide-react';

const BURSAR_NAV = [
  {
    label: 'ADMIN WORKSPACE',
    items: [
      { name: 'Approval Queue', href: '/admin/approvals', icon: Stamp },
      { name: 'Staff & Managers', href: '/admin/staff', icon: UsersRound },
    ],
  },
  {
    label: 'OVERSIGHT',
    items: [
      { name: 'Audit Trail', href: '/admin/audit', icon: History },
      { name: 'Admin Settings', href: '/admin/settings', icon: Settings },
    ],
  },
];

interface AdminSidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export function AdminSidebar({ isOpen = false, onClose }: AdminSidebarProps) {
  const pathname = usePathname();

  const sidebarContent = (
    <>
      {/* Brand */}
      <div className="admin-sidebar-brand">
        <div className="admin-brand-badge">
          <ShieldCheck className="w-5 h-5 text-white" />
        </div>
        <div>
          <div className="text-[19px] font-semibold tracking-tight text-white whitespace-nowrap">
            SchoolPOS
          </div>
          <div className="text-xs text-[#94a3b8] mt-1 whitespace-nowrap">
            Admin
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="admin-sidebar-nav">
        {BURSAR_NAV.map((group) => (
          <div key={group.label}>
            <div className="admin-nav-label">{group.label}</div>
            <div className="space-y-1">
              {group.items.map((item) => {
                const isActive =
                  pathname === item.href ||
                  (item.href !== '/admin' && pathname.startsWith(item.href));
                const Icon = item.icon;

                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    onClick={onClose}
                    className={cn(
                      'admin-nav-item',
                      isActive && 'admin-nav-item-active'
                    )}
                  >
                    <span className="admin-icon-box">
                      <Icon className="w-[18px] h-[18px]" />
                    </span>
                    <span className="text-sm font-medium">{item.name}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Status Card */}
      <div className="admin-status-card">
        <div className="flex items-center gap-2">
          <ShieldEllipsis className="w-4 h-4 text-white" />
          <span className="text-[13px] font-semibold text-white">Approval Controls</span>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-[#94a3b8]">Pending top-ups</span>
          <span className="admin-warning-chip-sm">—</span>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-[#94a3b8]">Approval service</span>
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-[#22c55e]" />
            <span className="text-[#dcfce7]">Active</span>
          </span>
        </div>
      </div>

      {/* Back to Main Dashboard link */}
      <div className="px-4 pb-4">
        <Link
          href="/"
          className="admin-nav-item text-[#94a3b8] hover:text-white transition-colors"
          onClick={onClose}
        >
          <span className="admin-icon-box">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </span>
          <span className="text-xs font-medium">Back to Main Dashboard</span>
        </Link>
      </div>
    </>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="admin-sidebar hidden md:flex">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {isOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
          />
          <aside className="admin-sidebar relative w-72 h-full shadow-2xl flex animate-in slide-in-from-left duration-300">
            <button
              onClick={onClose}
              className="absolute top-6 right-4 p-1.5 text-[#94a3b8] hover:text-white hover:bg-white/10 rounded-full transition-colors z-10"
            >
              <X className="w-5 h-5" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
