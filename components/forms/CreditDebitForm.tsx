'use client';

import * as React from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ArrowUpRight, ArrowDownRight, CheckCircle2 } from 'lucide-react';

interface CreditDebitFormProps {
  onClose: () => void;
  /** Called after a successful transaction so parent can refresh data */
  onSuccess?: () => void;
  type: 'credit' | 'debit';
  /** The WALLET id (not student id) — obtain from student.wallets.id */
  walletId: number;
  /** Optional current balance for UI display */
  currentBalance?: number;
}

export function CreditDebitForm({
  onClose,
  onSuccess,
  type,
  walletId,
  currentBalance,
}: CreditDebitFormProps) {
  const [loading, setLoading] = React.useState(false);
  const [error, setError]   = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState(false);
  const [amount, setAmount] = React.useState('');
  const [reason, setReason] = React.useState('');

  const isCredit = type === 'credit';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const amountValue = parseFloat(amount);
    if (isNaN(amountValue) || amountValue <= 0) {
      setError('Please enter a valid positive amount.');
      return;
    }
    if (!reason.trim()) {
      setError('Please provide a reason or reference note.');
      return;
    }

    setLoading(true);
    try {
      // Route: POST /api/wallets/:walletId/credit  OR  /api/wallets/:walletId/debit
      const endpoint = `/api/wallets/${walletId}/${type}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: amountValue,
          reference_note: reason.trim(),
          // 'reason' field is also accepted by the schema for debit
          reason: reason.trim(),
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.message || `Server error: ${res.status}`);
      }

      // Briefly show success state, then close and notify parent
      setSuccess(true);
      setTimeout(() => {
        onSuccess?.();
        onClose();
      }, 900);
    } catch (err: any) {
      setError(err.message || 'An unexpected error occurred.');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="flex flex-col items-center justify-center py-16 space-y-3 animate-in fade-in">
        <CheckCircle2 className="w-12 h-12 text-[#38A169]" />
        <p className="text-white font-semibold text-base">
          {isCredit ? 'Credit Request Submitted!' : 'Debit Applied!'}
        </p>
        <p className="text-[#A0AEC0] text-sm">
          {isCredit ? 'Pending admin approval.' : 'Balance updated successfully.'}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Context info */}
      <div className="flex items-center gap-3 p-3 rounded-lg bg-[#0E1217] border border-[#2D3748]">
        <div className={`p-2 rounded-lg ${isCredit ? 'bg-[#38A169]/10' : 'bg-red-500/10'}`}>
          {isCredit
            ? <ArrowUpRight className="w-5 h-5 text-[#38A169]" />
            : <ArrowDownRight className="w-5 h-5 text-red-400" />}
        </div>
        <div>
          <p className="text-white text-sm font-medium">
            {isCredit ? 'Credit Wallet' : 'Debit Wallet'}
          </p>
          <p className="text-[#A0AEC0] text-xs">
            {isCredit
              ? 'Add funds to this student\'s wallet.'
              : 'Remove funds or apply a charge from this wallet.'}
          </p>
        </div>
        {currentBalance !== undefined && (
          <div className="ml-auto text-right">
            <p className="text-xs text-[#A0AEC0]">Current Balance</p>
            <p className="text-white font-semibold text-sm">
              ₦{currentBalance.toLocaleString('en-NG', { minimumFractionDigits: 2 })}
            </p>
          </div>
        )}
      </div>

      {/* Error message */}
      {error && (
        <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-sm text-red-400 font-medium">
          {error}
        </div>
      )}

      <div className="space-y-4">
        <Input
          label="Amount (₦)"
          type="number"
          step="0.01"
          min="1"
          required
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          icon={<span className="text-[#A0AEC0] font-medium mr-1 border-r border-[#2D3748] pr-2">₦</span>}
          placeholder="0.00"
        />
        <Input
          label="Reason / Reference Note"
          type="text"
          placeholder={isCredit ? 'e.g. Weekly Allowance' : 'e.g. Outstanding balance'}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          required
        />
      </div>

      <div className="pt-6 border-t border-[#2D3748] flex gap-3">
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
          className="flex-1 font-semibold"
          disabled={loading}
        >
          {loading ? 'Processing...' : `Confirm ${isCredit ? 'Credit' : 'Debit'}`}
        </Button>
      </div>
    </form>
  );
}
