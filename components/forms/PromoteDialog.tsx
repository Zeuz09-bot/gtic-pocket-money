'use client';

import * as React from 'react';
import { Button } from '@/components/ui/Button';
import { GraduationCap, ArrowRight } from 'lucide-react';

interface PromoteDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

interface SessionOption {
  id: number;
  name: string;
  is_active: boolean;
}

export function PromoteDialog({ isOpen, onClose, onSuccess }: PromoteDialogProps) {
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<{ promoted_count: number; skipped_ss3_count: number } | null>(null);
  const [sessionId, setSessionId] = React.useState('');
  const [sessions, setSessions] = React.useState<SessionOption[]>([]);

  React.useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      setError(null);
      setResult(null);
      // Fetch sessions
      fetch('/api/sessions')
        .then(r => r.json())
        .then(json => {
          if (json.data) {
            setSessions(json.data);
            const active = json.data.find((s: SessionOption) => s.is_active);
            if (active) setSessionId(String(active.id));
          }
        })
        .catch(() => {});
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
    if (!sessionId) return;

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch('/api/students/promote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_id: parseInt(sessionId) }),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Promotion failed');

      setResult(json.data);
      onSuccess?.();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      {/* Dialog */}
      <div className="relative w-full max-w-lg bg-[#151A23] border border-[#2D3748] rounded-xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <form onSubmit={handleSubmit}>
          <div className="p-6">
            {/* Header */}
            <div className="flex flex-col items-center text-center mb-6">
              <div className="w-14 h-14 rounded-full bg-blue-500/10 border border-blue-500/20 flex items-center justify-center mb-4">
                <GraduationCap className="w-7 h-7 text-blue-400" />
              </div>
              <h2 className="text-xl font-semibold text-white mb-1">Promote Students</h2>
              <p className="text-sm text-[#A0AEC0]">
                Move all active students to the next class level. SS3 students will be skipped (must be graduated separately).
              </p>
            </div>

            {error && (
              <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-sm text-red-500 font-medium mb-4">
                {error}
              </div>
            )}

            {result && (
              <div className="p-4 bg-[#38A169]/10 border border-[#38A169]/20 rounded-lg mb-4">
                <p className="text-sm text-[#38A169] font-semibold mb-1">Promotion Complete!</p>
                <p className="text-xs text-[#A0AEC0]">
                  {result.promoted_count} student{result.promoted_count !== 1 ? 's' : ''} promoted.
                  {result.skipped_ss3_count > 0 && (
                    <> {result.skipped_ss3_count} SS3 student{result.skipped_ss3_count !== 1 ? 's' : ''} skipped.</>
                  )}
                </p>
              </div>
            )}

            {/* Session Selection */}
            <div className="mb-4">
              <label className="block text-xs font-semibold text-[#A0AEC0] mb-1.5">Academic Session</label>
              <select
                className="flex h-12 w-full rounded-lg bg-[#0E1217] border border-[#2D3748] px-3 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-[#C0392B] focus:border-[#C0392B] appearance-none"
                value={sessionId}
                onChange={(e) => setSessionId(e.target.value)}
                required
              >
                <option value="" disabled>Select session...</option>
                {sessions.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.name} {s.is_active ? '(Active)' : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Promotion flow visual */}
            <div className="bg-[#0E1217] border border-[#2D3748] rounded-lg p-4">
              <p className="text-xs text-[#A0AEC0] font-medium mb-3">Promotion Path:</p>
              <div className="flex items-center justify-center gap-2 flex-wrap text-xs font-medium text-[#A0AEC0]">
                {['JSS1', 'JSS2', 'JSS3', 'SS1', 'SS2', 'SS3'].map((c, i, arr) => (
                  <React.Fragment key={c}>
                    <span className="px-2 py-1 rounded bg-[#1F2937] border border-[#2D3748] text-white">{c}</span>
                    {i < arr.length - 1 && <ArrowRight className="w-3 h-3 text-[#555555]" />}
                  </React.Fragment>
                ))}
              </div>
            </div>

            {/* Warning */}
            <div className="mt-4 p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-lg">
              <p className="text-xs text-yellow-500 font-medium">
                ⚠ This action is <strong>irreversible</strong>. All active students (except SS3) will be moved to the next class.
              </p>
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 bg-[#0E1217] border-t border-[#2D3748] flex gap-3">
            <Button type="button" variant="outline" className="flex-1" onClick={onClose} disabled={loading}>
              {result ? 'Close' : 'Cancel'}
            </Button>
            {!result && (
              <Button type="submit" variant="primary" className="flex-1" disabled={loading || !sessionId}>
                {loading ? 'Promoting...' : 'Confirm Promotion'}
              </Button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
