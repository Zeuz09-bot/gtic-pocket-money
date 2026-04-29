'use client';

import * as React from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

interface StudentFormProps {
  onClose: () => void;
  onSuccess?: () => void;
}

interface ClassOption {
  id: number;
  name: string;
}

interface SessionOption {
  id: number;
  name: string;
  is_active: boolean;
}

export function StudentForm({ onClose, onSuccess }: StudentFormProps) {
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [classes, setClasses] = React.useState<ClassOption[]>([]);
  const [sessions, setSessions] = React.useState<SessionOption[]>([]);

  // Form state
  const [studentId, setStudentId] = React.useState('');
  const [firstName, setFirstName] = React.useState('');
  const [lastName, setLastName] = React.useState('');
  const [classId, setClassId] = React.useState('');
  const [sessionId, setSessionId] = React.useState('');
  const [initialBalance, setInitialBalance] = React.useState('');

  // Fetch classes and sessions on mount
  React.useEffect(() => {
    // We'll fetch sessions from /api/sessions
    fetch('/api/sessions')
      .then(r => r.json())
      .then(json => {
        if (json.data) {
          setSessions(json.data);
          // Auto-select active session
          const active = json.data.find((s: SessionOption) => s.is_active);
          if (active) setSessionId(String(active.id));
        }
      })
      .catch(() => {});

    // Fetch classes by querying students search endpoint (which queries classes table)
    // Or we can fetch from the students API and deduce classes from there
    // Since we don't have a dedicated classes API, we'll use hardcoded class options
    // that match the DB. The search API resolves class names to IDs internally.
    // For the form, we need actual class IDs. Let's create a lightweight approach.
    // We'll fetch a student search to get class info, or better:
    // Let's just add known classes. The promote API fetches classes, so they exist in DB.
    setClasses([
      { id: 1, name: 'JSS1' },
      { id: 2, name: 'JSS2' },
      { id: 3, name: 'JSS3' },
      { id: 4, name: 'SS1' },
      { id: 5, name: 'SS2' },
      { id: 6, name: 'SS3' },
    ]);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/students', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student_id: studentId,
          first_name: firstName,
          last_name: lastName,
          class_id: parseInt(classId),
          session_id: parseInt(sessionId),
        }),
      });

      const json = await res.json();

      if (!res.ok) {
        throw new Error(json.message || 'Failed to create student');
      }

      // If initial balance > 0, credit the wallet
      const bal = parseFloat(initialBalance);
      if (bal > 0 && json.data?.wallet?.id) {
        await fetch(`/api/wallets/${json.data.wallet.id}/credit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            amount: bal,
            reference_note: 'Initial deposit on enrollment',
          }),
        });
      }

      onSuccess?.();
      onClose();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 flex flex-col h-full">
      <div className="flex-1 space-y-6">
        <div className="mb-4">
          <p className="text-[#A0AEC0] text-sm leading-relaxed">
            Enter the basic information for the new student. This will immediately make them available for orders.
          </p>
        </div>

        {error && (
          <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-sm text-red-500 font-medium">
            {error}
          </div>
        )}

        <div className="space-y-4">
          <Input
            label="Student ID"
            placeholder="e.g. STU-0001"
            required
            value={studentId}
            onChange={(e) => setStudentId(e.target.value)}
          />

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="First Name"
              placeholder="e.g. John"
              required
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
            />
            <Input
              label="Last Name"
              placeholder="e.g. Doe"
              required
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="w-full">
              <label className="block text-xs font-semibold text-[#A0AEC0] mb-1.5">
                Class Assignment
              </label>
              <select
                className="flex h-10 w-full rounded-lg bg-[#0E1217] border border-[#2D3748] px-3 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-[#C0392B] focus:border-[#C0392B] appearance-none"
                required
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
              >
                <option value="" disabled>Select a class ...</option>
                {classes.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>

            <div className="w-full">
              <label className="block text-xs font-semibold text-[#A0AEC0] mb-1.5">
                Academic Session
              </label>
              <select
                className="flex h-10 w-full rounded-lg bg-[#0E1217] border border-[#2D3748] px-3 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-[#C0392B] focus:border-[#C0392B] appearance-none"
                required
                value={sessionId}
                onChange={(e) => setSessionId(e.target.value)}
              >
                <option value="" disabled>Select session ...</option>
                {sessions.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.name} {s.is_active ? '(Active)' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <Input
            label="Initial Balance Deposit"
            placeholder="0.00"
            type="number"
            step="0.01"
            min="0"
            value={initialBalance}
            onChange={(e) => setInitialBalance(e.target.value)}
            icon={<span className="text-[#A0AEC0] font-medium mr-1 border-r border-[#2D3748] pr-2">₦</span>}
          />
        </div>
      </div>

      <div className="pt-6 border-t border-[#2D3748] flex gap-3 mt-auto pb-4">
        <Button
          type="submit"
          variant="primary"
          className="flex-1 font-semibold"
          disabled={loading}
        >
          {loading ? 'Processing...' : 'Create Student'}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="flex-1 font-semibold"
          onClick={onClose}
          disabled={loading}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
