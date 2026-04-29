'use client';

import * as React from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Wallet, CheckCircle2 } from 'lucide-react';

interface TopUpModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  studentName: string;
  /**
   * The WALLET id — must come from student.wallets.id, NOT student.id.
   * The /api/wallets/:id/credit route expects a wallet ID.
   */
  walletId: number;
  currentBalance: string;
}

export function TopUpModal({
  isOpen,
  onClose,
  onSuccess,
  studentName,
  walletId,
  currentBalance,
}: TopUpModalProps) {
  const [loading, setLoading]   = React.useState(false);
  const [error, setError]       = React.useState<string | null>(null);
  const [success, setSuccess]   = React.useState(false);
  const [amount, setAmount]     = React.useState('');
  const [reason, setReason]     = React.useState('');

  // Reset state whenever modal opens
  React.useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      setAmount('');
      setReason('');
      setError(null);
      setSuccess(false);
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const amountValue = parseFloat(amount);
    if (isNaN(amountValue) || amountValue <= 0) {
      setError('Please enter a valid positive amount.');
      return;
    }

    setLoading(true);
    try {
      // Use walletId (not studentId) — the route is /api/wallets/:walletId/credit
      const res = await fetch(`/api/wallets/${walletId}/credit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: amountValue,
          reference_note: reason.trim() || 'Wallet top-up',
          reason: reason.trim() || 'Wallet top-up',
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.message || 'Failed to credit wallet');
      }

      setSuccess(true);
      // Wait briefly then notify parent and close
      setTimeout(() => {
        onSuccess?.();
        onClose();
      }, 900);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
        onClick={!loading ? onClose : undefined}
      />

      {/* Dialog */}
      <div className="relative w-full max-w-md bg-[#151A23] border border-[#2D3748] rounded-xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {success ? (
          /* ── Success state ── */
          <div className="p-8 flex flex-col items-center text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-[#38A169]/10 border border-[#38A169]/20 flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8 text-[#38A169]" />
            </div>
            <h2 className="text-xl font-semibold text-white">Top-Up Submitted!</h2>
            <p className="text-sm text-[#A0AEC0]">
              ₦{parseFloat(amount).toLocaleString('en-NG', { minimumFractionDigits: 2 })} requested for{' '}
              <strong className="text-white">{studentName}</strong>. Pending admin approval.
            </p>
          </div>
        ) : (
          /* ── Normal form state ── */
          <form onSubmit={handleSubmit}>
            <div className="p-6">
              {/* Icon + heading */}
              <div className="flex flex-col items-center text-center mb-6">
                <div className="w-14 h-14 rounded-full bg-[#38A169]/10 border border-[#38A169]/20 flex items-center justify-center mb-4">
                  <Wallet className="w-7 h-7 text-[#38A169]" />
                </div>
                <h2 className="text-xl font-semibold text-white mb-1">Top Up Wallet</h2>
                <p className="text-sm text-[#A0AEC0]">
                  Add funds to <strong className="text-white">{studentName}</strong>&apos;s wallet
                </p>
              </div>

              {/* Error */}
              {error && (
                <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-sm text-red-500 font-medium mb-4">
                  {error}
                </div>
              )}

              {/* Balance display */}
              <div className="bg-[#0E1217] border border-[#2D3748] rounded-lg p-4 mb-6 text-center">
                <p className="text-xs text-[#555555] uppercase tracking-wider mb-1">Current Balance</p>
                <p className="text-2xl font-bold text-white">{currentBalance}</p>
              </div>

              {/* Form fields */}
              <div className="space-y-4">
                <Input
                  label="Amount to Credit"
                  type="number"
                  step="0.01"
                  min="1"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  icon={
                    <span className="text-[#A0AEC0] font-medium mr-1 border-r border-[#2D3748] pr-2">₦</span>
                  }
                  placeholder="0.00"
                />
                <Input
                  label="Notes / Reason"
                  type="text"
                  placeholder="e.g. Weekly Allowance"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 bg-[#0E1217] border-t border-[#2D3748] flex gap-3">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={onClose}
                disabled={loading}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                className="flex-1"
                disabled={loading}
              >
                {loading ? 'Processing...' : 'Confirm Top Up'}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
