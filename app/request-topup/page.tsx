'use client';

import * as React from 'react';
import { Wallet, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

interface FormData {
  student_id: string;
  amount: string;
  reason: string;
}

interface SubmitResult {
  success: boolean;
  message: string;
  transaction?: {
    id: number;
    reference: string;
    amount: number;
    status: string;
    student_name: string;
    created_at: string;
  };
}

export default function RequestTopupPage() {
  const [formData, setFormData] = React.useState<FormData>({
    student_id: '',
    amount: '',
    reason: '',
  });
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<SubmitResult | null>(null);

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(amount);

  const validateForm = (): boolean => {
    if (!formData.student_id.trim()) {
      setError('Student ID is required');
      return false;
    }
    if (!formData.amount.trim()) {
      setError('Amount is required');
      return false;
    }
    const amountNum = parseFloat(formData.amount);
    if (isNaN(amountNum) || amountNum <= 0) {
      setError('Amount must be a positive number');
      return false;
    }
    if (amountNum > 9999999.99) {
      setError('Amount exceeds maximum limit');
      return false;
    }
    // Check for max 2 decimal places
    if (formData.amount.includes('.') && formData.amount.split('.')[1].length > 2) {
      setError('Amount can have at most 2 decimal places');
      return false;
    }
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResult(null);

    if (!validateForm()) return;

    setLoading(true);
    try {
      const res = await fetch('/api/wallet/request-topup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student_id: formData.student_id.trim(),
          amount: parseFloat(formData.amount),
          reason: formData.reason.trim() || undefined,
        }),
      });

      const json = await res.json();

      if (!res.ok) {
        setError(json.message || 'Failed to submit request');
        return;
      }

      setResult({
        success: true,
        message: json.data.message,
        transaction: json.data.transaction,
      });

      // Reset form on success
      setFormData({ student_id: '', amount: '', reason: '' });
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (field: keyof FormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setError(null);
  };

  if (result?.success) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#0E1217] via-[#151A23] to-[#1A202C] flex items-center justify-center p-4">
        <div className="max-w-md w-full">
          <div className="bg-[#151A23] border border-[#2D3748] rounded-2xl p-8 shadow-2xl">
            <div className="flex flex-col items-center text-center">
              <div className="w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center mb-6">
                <CheckCircle2 className="w-8 h-8 text-green-400" />
              </div>
              <h2 className="text-2xl font-bold text-white mb-2">Request Submitted!</h2>
              <p className="text-[#A0AEC0] mb-6">{result.message}</p>

              {result.transaction && (
                <div className="w-full bg-[#0E1217] border border-[#2D3748] rounded-xl p-4 mb-6">
                  <div className="space-y-3 text-left">
                    <div className="flex justify-between">
                      <span className="text-[#A0AEC0] text-sm">Reference</span>
                      <span className="text-white font-mono text-sm">{result.transaction.reference}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#A0AEC0] text-sm">Amount</span>
                      <span className="text-white font-semibold">{formatCurrency(result.transaction.amount)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#A0AEC0] text-sm">Status</span>
                      <span className="text-yellow-400 font-medium">{result.transaction.status}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#A0AEC0] text-sm">Student</span>
                      <span className="text-white text-sm">{result.transaction.student_name}</span>
                    </div>
                  </div>
                </div>
              )}

              <p className="text-[#718096] text-sm mb-6">
                Your request is pending approval. You will receive your wallet credit once approved by the admin.
              </p>

              <Button
                onClick={() => setResult(null)}
                className="w-full bg-[#C0392B] hover:bg-[#A93226] text-white"
              >
                Submit Another Request
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0E1217] via-[#151A23] to-[#1A202C] flex items-center justify-center p-4">
      <div className="max-w-md w-full">
        <div className="bg-[#151A23] border border-[#2D3748] rounded-2xl p-8 shadow-2xl">
          {/* Header */}
          <div className="flex flex-col items-center text-center mb-8">
            <div className="w-16 h-16 bg-gradient-to-tr from-orange-400 to-yellow-600 rounded-2xl flex items-center justify-center mb-4 shadow-lg">
              <Wallet className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-white mb-2">Wallet Topup Request</h1>
            <p className="text-[#A0AEC0] text-sm">
              Submit a topup request for your student wallet. Requires admin approval.
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="student_id" className="block text-sm font-medium text-[#A0AEC0] mb-2">
                Student ID <span className="text-red-400">*</span>
              </label>
              <Input
                id="student_id"
                type="text"
                placeholder="e.g., STU2024001"
                value={formData.student_id}
                onChange={(e) => handleInputChange('student_id', e.target.value)}
                className="bg-[#0E1217] border-[#2D3748] text-white placeholder:text-[#555555] focus:border-[#C0392B]"
                disabled={loading}
              />
            </div>

            <div>
              <label htmlFor="amount" className="block text-sm font-medium text-[#A0AEC0] mb-2">
                Amount (₦) <span className="text-red-400">*</span>
              </label>
              <Input
                id="amount"
                type="number"
                step="0.01"
                min="0.01"
                max="9999999.99"
                placeholder="e.g., 5000.00"
                value={formData.amount}
                onChange={(e) => handleInputChange('amount', e.target.value)}
                className="bg-[#0E1217] border-[#2D3748] text-white placeholder:text-[#555555] focus:border-[#C0392B]"
                disabled={loading}
              />
            </div>

            <div>
              <label htmlFor="reason" className="block text-sm font-medium text-[#A0AEC0] mb-2">
                Reason (Optional)
              </label>
              <Input
                id="reason"
                type="text"
                placeholder="e.g., Weekly allowance"
                value={formData.reason}
                onChange={(e) => handleInputChange('reason', e.target.value)}
                className="bg-[#0E1217] border-[#2D3748] text-white placeholder:text-[#555555] focus:border-[#C0392B]"
                disabled={loading}
                maxLength={500}
              />
            </div>

            {/* Error Message */}
            {error && (
              <div className="flex items-start gap-3 bg-red-500/10 border border-red-500/30 rounded-lg p-3">
                <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
                <p className="text-red-400 text-sm">{error}</p>
              </div>
            )}

            {/* Submit Button */}
            <Button
              type="submit"
              disabled={loading}
              className="w-full bg-[#C0392B] hover:bg-[#A93226] text-white h-12 font-medium"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Submitting...
                </>
              ) : (
                'Submit Request'
              )}
            </Button>
          </form>

          {/* Info Note */}
          <div className="mt-6 p-4 bg-[#0E1217] border border-[#2D3748] rounded-lg">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-[#718096] flex-shrink-0 mt-0.5" />
              <div className="text-xs text-[#718096] space-y-1">
                <p>• Requests require admin approval before funds are credited</p>
                <p>• You can submit one request every 5 minutes</p>
                <p>• Maximum amount per request: ₦9,999,999.99</p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <p className="text-center text-[#555555] text-xs mt-6">
          Powered by GTIC Pocket Money System
        </p>
      </div>
    </div>
  );
}
