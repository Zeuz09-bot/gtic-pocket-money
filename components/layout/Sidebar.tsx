'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { X } from 'lucide-react';
import {
  LayoutDashboard,
  Users,
  Package,
  ArrowRightLeft,
  FileText,
  Settings,
  Zap,
  Wallet
} from 'lucide-react';

const NAV_ITEMS = [
  { group: 'OVERVIEW', items: [
    { name: 'Dashboard', href: '/', icon: LayoutDashboard }
  ]},
  { group: 'CORE OPERATIONS', items: [
    { name: 'Rapid Order Entry', href: '/rapid-order', icon: Zap, isPrimary: true },
    { name: 'Students & Classes', href: '/students', icon: Users },
    { name: 'Wallet', href: '/wallet', icon: Wallet },
    { name: 'Products & Stock', href: '/inventory', icon: Package },
    { name: 'Transactions', href: '/reports/transactions', icon: ArrowRightLeft }
  ]},
  { group: 'SYSTEM', items: [
    { name: 'Reports', href: '/reports', icon: FileText },
    { name: 'Settings', href: '/settings', icon: Settings }
  ]}
];

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
  userRole?: string;
}

export function Sidebar({ isOpen = false, onClose }: SidebarProps) {
  const pathname = usePathname();

  const sidebarContent = (
    <>
      {/* Logo Area */}
      <div className="h-20 flex items-center px-6 justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#C0392B] flex items-center justify-center">
            <span className="text-white font-bold text-lg">G</span>
          </div>
          <span className="text-white font-bold text-xl tracking-tight">SchoolPOS</span>
        </div>
        {/* Close button for mobile */}
        {onClose && (
          <button
            onClick={onClose}
            className="md:hidden p-2 -mr-2 text-[#A0AEC0] hover:text-white hover:bg-[#1F2937] rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto py-4 px-4 space-y-8">
        {NAV_ITEMS.map((group) => (
          <div key={group.group}>
            <h3 className="text-xs font-semibold text-[#555555] tracking-wider mb-3 px-2">
              {group.group}
            </h3>
            <div className="space-y-1">
              {group.items.map((item) => {
                const isActive = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
                const Icon = item.icon;
                
                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    onClick={onClose}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                      isActive 
                        ? (item.isPrimary ? "bg-[#C0392B] text-white" : "bg-[#1F2937] text-white")
                        : "text-[#A0AEC0] hover:bg-[#151A23] hover:text-white"
                    )}
                  >
                    <Icon className="w-5 h-5 flex-shrink-0" />
                    {item.name}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Footer / System Status */}
      <div className="p-4">
        <div className="bg-[#151A23] rounded-xl p-4 border border-[#2D3748]">
          <div className="flex items-center gap-2 mb-3">
            <LayoutDashboard className="w-4 h-4 text-[#A0AEC0]" />
            <span className="text-sm font-medium text-white">System Status</span>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#A0AEC0]">Supabase DB</span>
              <span className="text-[#38A169] flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[#38A169]"></span>
                Online
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#A0AEC0]">Railway API</span>
              <span className="text-[#38A169] flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[#38A169]"></span>
                Operational
              </span>
            </div>
          </div>
        </div>
      </div>
    </>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <div className="w-64 h-screen bg-[#0E1217] border-r border-[#2D3748] flex-col hidden md:flex flex-shrink-0">
        {sidebarContent}
      </div>

      {/* Mobile Sidebar Overlay */}
      {isOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
            onClick={onClose}
          />
          {/* Drawer */}
          <div className="relative w-72 h-full bg-[#0E1217] border-r border-[#2D3748] flex flex-col shadow-2xl animate-in slide-in-from-left duration-300">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
