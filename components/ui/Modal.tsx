'use client';

import * as React from 'react';
import { Button } from './Button';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  icon?: React.ReactNode;
  confirmText?: string;
  onConfirm?: () => void;
  isDestructive?: boolean;
  isLoading?: boolean;
}

export function Modal({ isOpen, onClose, title, children, icon, confirmText, onConfirm, isDestructive, isLoading }: ModalProps) {
  React.useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />
      
      {/* Dialog */}
      <div className="relative w-full max-w-md bg-[#151A23] border border-[#2D3748] rounded-xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        <div className="p-6">
          <div className="flex flex-col items-center text-center">
            {icon && (
              <div className="w-12 h-12 rounded-full bg-[#1F2937] border border-[#2D3748] flex items-center justify-center mb-4 text-[#A0AEC0]">
                {icon}
              </div>
            )}
            <h2 className="text-xl font-semibold text-white mb-2">{title}</h2>
            <div className="text-sm text-[#A0AEC0]">
              {children}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[#0E1217] border-t border-[#2D3748] flex gap-3">
          <Button variant="outline" className="flex-1" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          {onConfirm && (
            <Button 
              variant={isDestructive ? 'primary' : 'primary'} // usually destructive uses red, primary is red in GTIC
              className="flex-1"
              onClick={onConfirm}
              disabled={isLoading}
            >
              {isLoading ? 'Processing...' : (confirmText || 'Confirm')}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
