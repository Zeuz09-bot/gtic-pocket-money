'use client';

import * as React from 'react';
import { Bell, Search, ChevronDown, Menu, LogOut, Settings } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { signOut } from 'next-auth/react';

interface HeaderProps {
  userName: string;
  userRole: string;
  onMenuToggle?: () => void;
}

export function Header({ userName, userRole, onMenuToggle }: HeaderProps) {
  const router = useRouter();
  const [isProfileOpen, setIsProfileOpen] = React.useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = React.useState(false);
  const [notifications, setNotifications] = React.useState<any[]>([]);
  const profileRef = React.useRef<HTMLDivElement>(null);
  const notifRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setIsProfileOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setIsNotificationsOpen(false);
      }
    }
    if (isProfileOpen || isNotificationsOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isProfileOpen, isNotificationsOpen]);

  React.useEffect(() => {
    if (isNotificationsOpen) {
      fetch('/api/audit-logs?limit=5')
        .then(r => r.json())
        .then(data => {
          if (data.data && data.data.logs) {
            setNotifications(data.data.logs);
          }
        })
        .catch(() => {});
    }
  }, [isNotificationsOpen]);

  // Map role to display format
  const roleDisplay = userRole === 'admin' ? 'Admin' : 'Staff';

  const handleLogout = async () => {
    try {
      await signOut({ callbackUrl: '/login', redirect: true });
    } catch {
      // ignore
    }
  };

  return (
    <header className="h-20 border-b border-[#2D3748] bg-[#0E1217] flex items-center justify-between px-4 md:px-8 sticky top-0 z-10">
      {/* Left side: hamburger + spacer */}
      <div className="flex items-center gap-4 flex-1">
        {/* Mobile hamburger */}
        <button
          onClick={onMenuToggle}
          className="md:hidden p-2 -ml-1 text-[#A0AEC0] hover:text-white hover:bg-[#151A23] rounded-lg transition-colors"
          aria-label="Open sidebar"
        >
          <Menu className="w-6 h-6" />
        </button>
      </div>

      {/* Right side items */}
      <div className="flex items-center gap-4 md:gap-6">
        {/* Search Bar */}
        <div className="relative group hidden lg:block">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#A0AEC0]" />
          <input 
            type="text" 
            placeholder="Search students, orders..." 
            className="bg-[#151A23] border border-[#2D3748] rounded-lg pl-10 pr-12 py-2 text-sm text-white placeholder:text-[#555555] focus:outline-none focus:border-[#C0392B] transition-colors w-64 group-hover:bg-[#1A202C]"
          />
          <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
            <kbd className="bg-[#2D3748] text-[#A0AEC0] text-[10px] font-medium px-1.5 py-0.5 rounded border border-[#4A5568]">⌘</kbd>
            <kbd className="bg-[#2D3748] text-[#A0AEC0] text-[10px] font-medium px-1.5 py-0.5 rounded border border-[#4A5568]">K</kbd>
          </div>
        </div>

        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button 
            onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
            className={`w-10 h-10 rounded-full bg-[#151A23] border border-[#2D3748] flex items-center justify-center transition-colors relative ${isNotificationsOpen ? 'text-white border-[#A0AEC0]' : 'text-[#A0AEC0] hover:text-white'}`}
          >
            <Bell className="w-5 h-5" />
            <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#C0392B] border-2 border-[#151A23]"></span>
          </button>
          
          {isNotificationsOpen && (
            <div className="absolute right-0 top-full mt-2 w-80 bg-[#151A23] border border-[#2D3748] rounded-xl shadow-2xl z-50 animate-in fade-in zoom-in-95 duration-150 overflow-hidden">
               <div className="px-4 py-3 border-b border-[#2D3748] bg-[#0E1217]">
                 <h3 className="font-semibold text-white text-sm">Recent Activity</h3>
               </div>
               <div className="max-h-80 overflow-y-auto">
                 {notifications.length === 0 ? (
                   <p className="p-4 text-center text-sm text-[#A0AEC0]">No new notifications.</p>
                 ) : (
                   <div className="flex flex-col">
                     {notifications.map((notif: any) => (
                       <div key={notif.id} className="p-3 border-b border-[#2D3748] last:border-0 hover:bg-[#1A202C] transition-colors">
                         <div className="flex items-start gap-3">
                           <div className="w-8 h-8 rounded-full bg-[#1F2937] flex items-center justify-center flex-shrink-0">
                             <Bell className="w-3.5 h-3.5 text-[#A0AEC0]" />
                           </div>
                           <div>
                             <p className="text-sm font-medium text-white leading-tight">
                               {notif.action.replace(/_/g, ' ')}
                             </p>
                             <p className="text-xs text-[#A0AEC0] mt-1 line-clamp-2">
                               {notif.entity_table} {notif.entity_id} was updated.
                             </p>
                             <p className="text-[10px] text-[#555555] mt-1">
                               {new Date(notif.created_at).toLocaleString()}
                             </p>
                           </div>
                         </div>
                       </div>
                     ))}
                   </div>
                 )}
               </div>
            </div>
          )}
        </div>

        {/* User Profile Dropdown */}
        <div className="relative" ref={profileRef}>
          <div 
            className="flex items-center gap-3 pl-4 border-l border-[#2D3748] cursor-pointer group"
            onClick={() => setIsProfileOpen(!isProfileOpen)}
          >
            <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-orange-400 to-yellow-600 overflow-hidden border-2 border-transparent group-hover:border-[#C0392B] transition-colors flex items-center justify-center text-white font-bold">
              {userName?.[0]?.toUpperCase() || 'U'}
            </div>
            <div className="hidden md:block">
              <p className="text-sm font-semibold text-white leading-tight">{userName}</p>
              <p className="text-xs text-[#A0AEC0] mt-0.5">{roleDisplay}</p>
            </div>
            <ChevronDown className={`w-4 h-4 text-[#A0AEC0] transition-transform ${isProfileOpen ? 'rotate-180' : ''}`} />
          </div>

          {isProfileOpen && (
            <div className="absolute right-0 top-full mt-2 w-48 bg-[#151A23] border border-[#2D3748] rounded-xl shadow-2xl py-1 z-50 animate-in fade-in zoom-in-95 duration-150">
               <button 
                 onClick={() => { setIsProfileOpen(false); router.push('/settings'); }}
                 className="w-full flex items-center gap-3 px-4 py-2 text-sm text-[#A0AEC0] hover:text-white hover:bg-[#1F2937] transition-colors text-left"
               >
                 <Settings className="w-4 h-4" />
                 Settings
               </button>
               <button 
                 onClick={handleLogout}
                 className="w-full flex items-center gap-3 px-4 py-2 text-sm text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-colors text-left"
               >
                 <LogOut className="w-4 h-4" />
                 Logout
               </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
