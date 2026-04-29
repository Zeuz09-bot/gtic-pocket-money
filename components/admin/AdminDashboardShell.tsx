'use client';

import * as React from 'react';
import { AdminSidebar } from '@/components/admin/AdminSidebar';
import { AdminHeader } from '@/components/admin/AdminHeader';

interface AdminDashboardShellProps {
  userName: string;
  userRole: string;
  children: React.ReactNode;
}

export function AdminDashboardShell({ userName, userRole, children }: AdminDashboardShellProps) {
  const [sidebarOpen, setSidebarOpen] = React.useState(false);

  return (
    <div className="admin-shell">
      {/* Background orbs */}
      <div className="admin-bg-layer">
        <div className="admin-bg-orb-blue" />
        <div className="admin-bg-orb-red" />
      </div>

      <AdminSidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="admin-main-area">
        <AdminHeader
          userName={userName}
          userRole={userRole}
          onMenuToggle={() => setSidebarOpen(true)}
        />
        <div className="admin-content">
          {children}
        </div>
      </main>
    </div>
  );
}
