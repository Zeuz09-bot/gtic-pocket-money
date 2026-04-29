'use client';

import * as React from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { UserPlus } from 'lucide-react';

interface AddUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function AddUserModal({ isOpen, onClose, onSuccess }: AddUserModalProps) {
  const [loading, setLoading] = React.useState(false);
  const [name, setName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [role, setRole] = React.useState('staff');
  const [password, setPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    if (password.length < 12) {
      setError('Password must be at least 12 characters');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, role, password }),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.message || 'Failed to create user');
      
      setName('');
      setEmail('');
      setPassword('');
      setConfirmPassword('');
      setRole('staff');
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Add New System User"
      icon={<UserPlus className="w-5 h-5 text-blue-400" />}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-500 text-sm rounded-lg">
            {error}
          </div>
        )}
        
        <Input 
          label="Full Name" 
          required 
          value={name} 
          onChange={e => setName(e.target.value)} 
          placeholder="e.g. Jane Doe"
        />
        <Input 
          label="Email Address" 
          type="email" 
          required 
          value={email} 
          onChange={e => setEmail(e.target.value)} 
          placeholder="jane@example.com"
        />
        
        <div className="grid grid-cols-2 gap-4">
          <Input 
            label="Password" 
            type="password" 
            required 
            value={password} 
            onChange={e => setPassword(e.target.value)} 
            placeholder="Min 12 chars"
          />
          <Input 
            label="Confirm Password" 
            type="password" 
            required 
            value={confirmPassword} 
            onChange={e => setConfirmPassword(e.target.value)} 
            placeholder="Confirm password"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#A0AEC0] mb-1.5">Assign Role</label>
          <select 
            className="flex h-10 w-full rounded-lg bg-[#0E1217] border border-[#2D3748] px-3 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-[#C0392B] appearance-none"
            value={role}
            onChange={e => setRole(e.target.value)}
          >
            <option value="staff">Staff (Manager - Basic Access)</option>
            <option value="admin">Admin (Bursar - Full Access)</option>
          </select>
        </div>

        <div className="pt-4 flex gap-3">
          <Button type="button" variant="outline" className="w-full" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" className="w-full" disabled={loading}>
            {loading ? 'Creating...' : 'Create User'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
