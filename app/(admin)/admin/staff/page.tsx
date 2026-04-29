'use client';

import { useState, useEffect, useCallback } from 'react';
import { Search, Users, ClipboardList, Calculator, UserX, Pencil, Trash2, UserPlus, X, Eye, EyeOff } from 'lucide-react';

interface StaffUser {
  id: string;
  email: string;
  user_metadata: {
    first_name?: string;
    last_name?: string;
    role?: string;
  };
  app_metadata: {
    role?: string;
  };
  last_sign_in_at: string;
  created_at: string;
}

export default function StaffPage() {
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [editUser, setEditUser] = useState<StaffUser | null>(null);
  const [saving, setSaving] = useState(false);

  // Create user state
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({ name: '', email: '', role: 'staff', password: '', confirmPassword: '' });
  const [createError, setCreateError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [creating, setCreating] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/users');
      const json = await res.json();
      if (json.data) {
        setUsers(json.data || []);
      }
    } catch (e) {
      console.error('Failed to fetch users:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const filteredUsers = Array.isArray(users) ? users.filter((u) => {
    const name = `${u.user_metadata?.first_name || ''} ${u.user_metadata?.last_name || ''}`.toLowerCase();
    const email = u.email?.toLowerCase() || '';
    const role = u.user_metadata?.role || u.app_metadata?.role || '';

    const matchesSearch = !search || name.includes(search.toLowerCase()) || email.includes(search.toLowerCase());
    const matchesRole = roleFilter === 'all' || role === roleFilter;

    return matchesSearch && matchesRole;
  }) : [];

  const handleEdit = (user: StaffUser) => {
    setEditUser(user);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');
    if (!createForm.name.trim() || !createForm.email.trim() || !createForm.password) {
      setCreateError('Name, email, and password are required.');
      return;
    }
    if (createForm.password !== createForm.confirmPassword) {
      setCreateError('Passwords do not match.');
      return;
    }
    if (createForm.password.length < 8) {
      setCreateError('Password must be at least 8 characters.');
      return;
    }
    setCreating(true);
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name:     createForm.name.trim(),
          email:    createForm.email.trim().toLowerCase(),
          role:     createForm.role,
          password: createForm.password,
        }),
      });
      const json = await res.json();
      if (res.ok) {
        setShowCreate(false);
        setCreateForm({ name: '', email: '', role: 'staff', password: '', confirmPassword: '' });
        fetchUsers();
      } else {
        setCreateError(json.message || 'Failed to create user.');
      }
    } catch {
      setCreateError('Network error. Please try again.');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (user: StaffUser) => {
    if (!confirm(`Are you sure you want to delete ${user.user_metadata?.first_name || user.email}? This action cannot be undone.`)) return;

    setSaving(true);
    try {
      const res = await fetch('/api/users', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id }),
      });

      if (res.ok) {
        fetchUsers();
      } else {
        alert('Failed to delete user');
      }
    } catch {
      alert('Error deleting user');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUser) return;

    setSaving(true);
    try {
      const res = await fetch('/api/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: editUser.id,
          role: editUser.user_metadata?.role || editUser.app_metadata?.role || 'staff',
        }),
      });

      if (res.ok) {
        setEditUser(null);
        fetchUsers();
      } else {
        alert('Failed to update user role');
      }
    } catch {
      alert('Error updating user');
    } finally {
      setSaving(false);
    }
  };

  const stats = {
    total: Array.isArray(users) ? users.length : 0,
    staff: Array.isArray(users) ? users.filter((u) => (u.user_metadata?.role || u.app_metadata?.role) === 'staff' || !(u.user_metadata?.role || u.app_metadata?.role)).length : 0,
    admins: Array.isArray(users) ? users.filter((u) => (u.user_metadata?.role || u.app_metadata?.role) === 'admin').length : 0,
  };

  const getRoleLabel = (user: StaffUser) => {
    const role = user.user_metadata?.role || user.app_metadata?.role || 'staff';
    switch (role) {
      case 'admin': return 'Admin (Bursar)';
      default: return 'Staff (Manager)';
    }
  };

  const getRoleChipClass = (user: StaffUser) => {
    const role = user.user_metadata?.role || user.app_metadata?.role || 'staff';
    switch (role) {
      case 'admin': return 'admin-chip admin-chip-success';
      default: return 'admin-chip admin-chip-info';
    }
  };

  const getInitials = (user: StaffUser) => {
    const first = user.user_metadata?.first_name || user.email?.charAt(0) || '';
    const last = user.user_metadata?.last_name || '';
    return `${first[0] || ''}${last[0] || ''}`.toUpperCase();
  };

  const formatLastActive = (dateStr: string) => {
    if (!dateStr) return 'Never';
    const d = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - d.getTime();
    const hours = diff / (1000 * 60 * 60);

    if (hours < 24) {
      return `Today, ${d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })}`;
    } else if (hours < 48) {
      return `Yesterday, ${d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })}`;
    }
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <>
      {/* Metrics Grid */}
      <div className="admin-metrics-grid-4" style={{ display: 'grid' }}>
        <div className="glass-panel admin-metric-card">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-[#94a3b8]">Total Active Staff</span>
            <div className="admin-metric-icon">
              <Users className="w-[18px] h-[18px]" />
            </div>
          </div>
          <div className="text-[28px] font-semibold text-white" style={{ letterSpacing: '-0.02em' }}>
            {stats.total}
          </div>
        </div>
        <div className="glass-panel admin-metric-card">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-[#94a3b8]">Staff (Managers)</span>
            <div className="admin-metric-icon">
              <ClipboardList className="w-[18px] h-[18px]" />
            </div>
          </div>
          <div className="text-[28px] font-semibold text-white" style={{ letterSpacing: '-0.02em' }}>
            {stats.staff}
          </div>
        </div>
        <div className="glass-panel admin-metric-card">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-[#94a3b8]">Admin (Bursars)</span>
            <div className="admin-metric-icon">
              <Calculator className="w-[18px] h-[18px]" />
            </div>
          </div>
          <div className="text-[28px] font-semibold text-white" style={{ letterSpacing: '-0.02em' }}>
            {stats.admins}
          </div>
        </div>
        <div className="glass-panel admin-metric-card">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-[#94a3b8]">Suspended Accounts</span>
            <div className="admin-metric-icon admin-metric-icon-red">
              <UserX className="w-[18px] h-[18px]" />
            </div>
          </div>
          <div className="text-[28px] font-semibold text-white" style={{ letterSpacing: '-0.02em' }}>
            0
          </div>
        </div>
      </div>

      {/* Staff Directory */}
      <div className="glass-panel admin-queue-card">
        <div className="admin-section-title">
          <h2>Staff Directory</h2>
          <span className="text-xs text-[#94a3b8] whitespace-nowrap">
            Showing {filteredUsers.length} users
          </span>
        </div>

        {/* Toolbar */}
        <div className="admin-toolbar">
          <div className="admin-toolbar-left">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8] pointer-events-none" />
              <input
                type="text"
                placeholder="Search by name, role, or email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="admin-search-box pl-10"
                id="staff-search"
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="admin-select"
              id="staff-role-filter"
            >
              <option value="all">Role: All Roles</option>
              <option value="staff">Role: Staff (Manager)</option>
              <option value="admin">Role: Admin (Bursar)</option>
            </select>
          </div>
          <div className="admin-toolbar-right">
            <button
              className="admin-btn admin-btn-primary flex items-center gap-2"
              onClick={() => { setShowCreate(true); setCreateError(''); }}
              id="create-user-btn"
            >
              <UserPlus className="w-4 h-4" />
              <span>Add User</span>
            </button>
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div className="admin-loading">
            <div className="admin-spinner" />
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="admin-empty">
            <Users className="w-12 h-12 text-[#94a3b8]/40" />
            <p className="text-sm">No staff members found.</p>
          </div>
        ) : (
          <div className="admin-table-wrapper">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Staff Member</th>
                  <th>System Role</th>
                  <th>Email</th>
                  <th>Last Active</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <div className="admin-cell-user">
                        <div className="admin-avatar-initials">
                          {getInitials(user)}
                        </div>
                        <div className="admin-cell-meta">
                          <div className="admin-cell-name">
                            {user.user_metadata?.first_name
                              ? `${user.user_metadata.first_name} ${user.user_metadata.last_name || ''}`
                              : user.email}
                          </div>
                          <div className="admin-cell-sub">{user.id.slice(0, 8)}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className={getRoleChipClass(user)}>{getRoleLabel(user)}</span>
                    </td>
                    <td className="admin-text-muted">{user.email}</td>
                    <td className="admin-text-muted admin-mono" style={{ fontSize: '13px' }}>
                      {formatLastActive(user.last_sign_in_at)}
                    </td>
                    <td>
                      <span className="admin-chip admin-chip-success">Active</span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div className="admin-approval-actions">
                        <button className="admin-btn-icon" title="Edit" onClick={() => handleEdit(user)}>
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button className="admin-btn-icon" title="Delete" onClick={() => handleDelete(user)}>
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {editUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-[#151A23] border border-[#2D3748] rounded-xl p-6 w-full max-w-md shadow-2xl">
            <h2 className="text-xl font-semibold text-white mb-4">Edit Staff Role</h2>
            <form onSubmit={handleSave}>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm text-[#94a3b8] mb-2">Name</label>
                  <input
                    type="text"
                    value={`${editUser.user_metadata?.first_name || ''} ${editUser.user_metadata?.last_name || ''}`}
                    disabled
                    className="w-full bg-[#0E1217] border border-[#2D3748] rounded-lg px-4 py-2 text-white text-sm opacity-50"
                  />
                </div>
                <div>
                  <label className="block text-sm text-[#94a3b8] mb-2">Email</label>
                  <input
                    type="text"
                    value={editUser.email}
                    disabled
                    className="w-full bg-[#0E1217] border border-[#2D3748] rounded-lg px-4 py-2 text-white text-sm opacity-50"
                  />
                </div>
                <div>
                  <label className="block text-sm text-[#94a3b8] mb-2">Role</label>
                  <select
                    value={editUser.user_metadata?.role || editUser.app_metadata?.role || 'staff'}
                    onChange={(e) => {
                      setEditUser({
                        ...editUser,
                        user_metadata: { ...editUser.user_metadata, role: e.target.value },
                      });
                    }}
                    className="w-full bg-[#0E1217] border border-[#2D3748] rounded-lg px-4 py-2 text-white text-sm focus:outline-none focus:border-[#C0392B]"
                  >
                    <option value="staff">Staff (Manager)</option>
                    <option value="admin">Admin (Bursar)</option>
                  </select>
                </div>
              </div>
              <div className="flex gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setEditUser(null)}
                  className="flex-1 px-4 py-2 border border-[#2D3748] rounded-lg text-[#A0AEC0] hover:text-white hover:bg-white/10 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 px-4 py-2 bg-[#C0392B] rounded-lg text-white hover:bg-[#A03025] transition-colors disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create User Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-[#151A23] border border-[#2D3748] rounded-xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-[#C0392B]" />
                <h2 className="text-xl font-semibold text-white">Add New User</h2>
              </div>
              <button
                onClick={() => { setShowCreate(false); setCreateError(''); }}
                className="p-1.5 rounded-md text-[#94a3b8] hover:text-white hover:bg-white/10 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreate}>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-[#94a3b8] mb-1.5">Full Name</label>
                  <input
                    type="text"
                    value={createForm.name}
                    onChange={e => setCreateForm(p => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. Amara Johnson"
                    required
                    className="w-full bg-[#0E1217] border border-[#2D3748] rounded-lg px-4 py-2.5 text-white text-sm placeholder:text-[#555] focus:outline-none focus:border-[#C0392B] transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#94a3b8] mb-1.5">Email Address</label>
                  <input
                    type="email"
                    value={createForm.email}
                    onChange={e => setCreateForm(p => ({ ...p, email: e.target.value }))}
                    placeholder="e.g. staff@gtic.com"
                    required
                    className="w-full bg-[#0E1217] border border-[#2D3748] rounded-lg px-4 py-2.5 text-white text-sm placeholder:text-[#555] focus:outline-none focus:border-[#C0392B] transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#94a3b8] mb-1.5">Role</label>
                  <select
                    value={createForm.role}
                    onChange={e => setCreateForm(p => ({ ...p, role: e.target.value }))}
                    className="w-full bg-[#0E1217] border border-[#2D3748] rounded-lg px-4 py-2.5 text-white text-sm focus:outline-none focus:border-[#C0392B] transition-colors appearance-none"
                  >
                    <option value="staff">Staff (Manager)</option>
                    <option value="admin">Admin (Bursar)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#94a3b8] mb-1.5">Password</label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={createForm.password}
                      onChange={e => setCreateForm(p => ({ ...p, password: e.target.value }))}
                      placeholder="Min. 8 characters"
                      required
                      className="w-full bg-[#0E1217] border border-[#2D3748] rounded-lg px-4 py-2.5 pr-10 text-white text-sm placeholder:text-[#555] focus:outline-none focus:border-[#C0392B] transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(p => !p)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-white transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#94a3b8] mb-1.5">Confirm Password</label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={createForm.confirmPassword}
                    onChange={e => setCreateForm(p => ({ ...p, confirmPassword: e.target.value }))}
                    placeholder="Re-enter password"
                    required
                    className="w-full bg-[#0E1217] border border-[#2D3748] rounded-lg px-4 py-2.5 text-white text-sm placeholder:text-[#555] focus:outline-none focus:border-[#C0392B] transition-colors"
                  />
                </div>

                {createError && (
                  <div className="flex items-center gap-2 text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                    <X className="w-4 h-4 shrink-0" />
                    {createError}
                  </div>
                )}
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => { setShowCreate(false); setCreateError(''); }}
                  className="flex-1 px-4 py-2.5 border border-[#2D3748] rounded-lg text-[#A0AEC0] hover:text-white hover:bg-white/10 transition-colors text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  id="create-user-submit"
                  className="flex-1 px-4 py-2.5 bg-[#C0392B] rounded-lg text-white hover:bg-[#A03025] transition-colors disabled:opacity-50 text-sm font-semibold flex items-center justify-center gap-2"
                >
                  {creating ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4" /> Create User
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
