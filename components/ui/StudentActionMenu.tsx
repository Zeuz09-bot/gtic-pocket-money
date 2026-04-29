'use client';

import * as React from 'react';
import { MoreVertical, Wallet, Edit2, Archive, Eye } from 'lucide-react';

interface StudentActionMenuProps {
  onTopUp?: () => void;
  onEdit?: () => void;
  onViewProfile?: () => void;
  onArchive?: () => void;
  onDelete?: () => void;
}

export function StudentActionMenu({ onTopUp, onEdit, onViewProfile, onArchive, onDelete }: StudentActionMenuProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  const menuRef = React.useRef<HTMLDivElement>(null);

  // Close on outside click
  React.useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const menuItems = [
    { label: 'View Profile', icon: Eye, action: onViewProfile, color: 'text-[#A0AEC0]' },
    { label: 'Top Up Wallet', icon: Wallet, action: onTopUp, color: 'text-[#38A169]' },
    { label: 'Edit Details', icon: Edit2, action: onEdit, color: 'text-[#A0AEC0]' },
    { label: 'Archive Student', icon: Archive, action: onArchive, color: 'text-[#A0AEC0]' },
    { label: 'Delete Student', icon: Archive, action: onDelete, color: 'text-red-400' },
  ];

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen(!isOpen);
        }}
        className="p-1.5 rounded-md hover:bg-[#1F2937] text-[#A0AEC0] hover:text-white border border-transparent hover:border-[#2D3748] transition-colors"
      >
        <MoreVertical className="w-4 h-4" />
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full mt-1 w-48 bg-[#151A23] border border-[#2D3748] rounded-lg shadow-2xl z-20 py-1 animate-in fade-in zoom-in-95 duration-150">
          {menuItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                onClick={(e) => {
                  e.stopPropagation();
                  setIsOpen(false);
                  item.action?.();
                }}
                className="w-full flex items-center gap-3 px-3 py-2.5 text-sm hover:bg-[#1F2937] transition-colors text-left"
              >
                <Icon className={`w-4 h-4 ${item.color}`} />
                <span className={item.color === 'text-red-400' ? 'text-red-400' : 'text-white'}>{item.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
