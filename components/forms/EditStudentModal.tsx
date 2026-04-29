'use client';

import * as React from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Edit2 } from 'lucide-react';

interface EditStudentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  student: {
    id: number;
    firstName: string;
    lastName: string;
    classId: number;
    className: string;
    status: string;
  };
}

export function EditStudentModal({ isOpen, onClose, onSuccess, student }: EditStudentModalProps) {
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [firstName, setFirstName] = React.useState(student.firstName);
  const [lastName, setLastName] = React.useState(student.lastName);
  const [classId, setClassId] = React.useState(String(student.classId));
  const [status, setStatus] = React.useState(student.status);

  // Reset fields when student changes
  React.useEffect(() => {
    setFirstName(student.firstName);
    setLastName(student.lastName);
    setClassId(String(student.classId));
    setStatus(student.status);
    setError(null);
  }, [student]);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/students/${student.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          first_name: firstName,
          last_name: lastName,
          class_id: parseInt(classId),
          status: status.toLowerCase(),
        }),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Failed to update student');

      onSuccess?.();
      onClose();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Hardcoded class list matching DB (same as StudentForm)
  const classes = [
    { id: 1, name: 'JSS1' },
    { id: 2, name: 'JSS2' },
    { id: 3, name: 'JSS3' },
    { id: 4, name: 'SS1' },
    { id: 5, name: 'SS2' },
    { id: 6, name: 'SS3' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Dialog */}
      <div className="relative w-full max-w-md bg-[#151A23] border border-[#2D3748] rounded-xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <form onSubmit={handleSubmit}>
          <div className="p-6">
            {/* Header */}
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-full bg-[#1F2937] border border-[#2D3748] flex items-center justify-center">
                <Edit2 className="w-5 h-5 text-[#A0AEC0]" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-white">Edit Student Details</h2>
                <p className="text-xs text-[#A0AEC0]">Update student information below</p>
              </div>
            </div>

            {error && (
              <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-sm text-red-500 font-medium mb-4">
                {error}
              </div>
            )}

            {/* Form Fields */}
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <Input label="First Name" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
                <Input label="Last Name" value={lastName} onChange={(e) => setLastName(e.target.value)} required />
              </div>
              <div className="w-full">
                <label className="block text-xs font-semibold text-[#A0AEC0] mb-1.5">
                  Class Assignment
                </label>
                <select
                  className="flex h-10 w-full rounded-lg bg-[#0E1217] border border-[#2D3748] px-3 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-[#C0392B] focus:border-[#C0392B] appearance-none"
                  value={classId}
                  onChange={(e) => setClassId(e.target.value)}
                  required
                >
                  {classes.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="w-full">
                <label className="block text-xs font-semibold text-[#A0AEC0] mb-1.5">
                  Status
                </label>
                <select
                  className="flex h-10 w-full rounded-lg bg-[#0E1217] border border-[#2D3748] px-3 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-[#C0392B] focus:border-[#C0392B] appearance-none"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  required
                >
                  <option value="active">Active</option>
                  <option value="graduated">Graduated</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 bg-[#0E1217] border-t border-[#2D3748] flex gap-3">
            <Button type="button" variant="outline" className="flex-1" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" className="flex-1" disabled={loading}>
              {loading ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
