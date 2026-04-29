'use client';

import * as React from 'react';
import {
  Settings as SettingsIcon, User, Shield, Globe, Bell, Save,
  Plus, Edit2, Trash2, CheckCircle2, Loader2, RefreshCcw,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/Table';
import { AddUserModal } from '@/components/forms/AddUserModal';

export default function SettingsPage() {
  const [activeTab, setActiveTab] = React.useState<'general' | 'users' | 'preferences'>('general');

  const [users, setUsers]           = React.useState<any[]>([]);
  const [sessions, setSessions]     = React.useState<any[]>([]);
  const [showAddUser, setShowAddUser] = React.useState(false);

  /* ── Session Create (direct) ── */
  const [newDirectSession, setNewDirectSession] = React.useState('');
  const [creatingDirect, setCreatingDirect]     = React.useState(false);
  const [createError, setCreateError]           = React.useState<string | null>(null);

  /* ── Session Rollover ── */
  const [newSession, setNewSession]       = React.useState('');
  const [sessionCreating, setSessionCreating] = React.useState(false);

  /* ── Session state ── */
  const [sessionDeleting, setSessionDeleting]   = React.useState<number | null>(null);
  const [sessionActivating, setSessionActivating] = React.useState<number | null>(null);
  const [feedback, setFeedback]                 = React.useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const showFeedback = (type: 'ok' | 'err', msg: string) => {
    setFeedback({ type, msg });
    setTimeout(() => setFeedback(null), 5000);
  };

  // ── Data fetchers ─────────────────────────────────────────────────────────
  const fetchUsers = React.useCallback(() => {
    fetch('/api/users')
      .then(r => r.json())
      .then(data => { if (data.data) setUsers(data.data); })
      .catch(() => {});
  }, []);

  const fetchSessions = React.useCallback(() => {
    fetch('/api/sessions')
      .then(r => r.json())
      .then(data => {
        if (data.data) setSessions(data.data);
        else if (data.error) showFeedback('err', data.message || 'Could not load sessions');
      })
      .catch(() => showFeedback('err', 'Network error fetching sessions'));
  }, []);

  React.useEffect(() => {
    if (activeTab === 'users')   fetchUsers();
    if (activeTab === 'general') fetchSessions();
  }, [activeTab, fetchUsers, fetchSessions]);

  // ── Create new session (direct, no rollover) ──────────────────────────────
  const handleCreateSession = async () => {
    const name = newDirectSession.trim();
    if (!name) { setCreateError('Session name is required'); return; }

    setCreatingDirect(true);
    setCreateError(null);
    try {
      const res  = await fetch('/api/sessions', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ name, is_active: sessions.length === 0 }), // auto-activate if first
      });
      const json = await res.json();
      if (res.ok) {
        setNewDirectSession('');
        fetchSessions();
        showFeedback('ok', `Session "${name}" created successfully.`);
      } else {
        setCreateError(json.message || `Error ${res.status}: ${json.error}`);
      }
    } catch (e: any) {
      setCreateError('Network error: ' + e.message);
    } finally {
      setCreatingDirect(false);
    }
  };

  // ── Rollover to new session ───────────────────────────────────────────────
  const handleRolloverSession = async () => {
    const name = newSession.trim();
    if (!name.match(/^\d{4}\/\d{4}$/)) {
      showFeedback('err', 'Use format YYYY/YYYY (e.g. 2026/2027)');
      return;
    }
    if (!confirm('Rollover into a new session? This will lock the current session and carry forward balances.')) return;
    setSessionCreating(true);
    try {
      const res  = await fetch('/api/sessions/rollover', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ new_session_name: name }),
      });
      const json = await res.json();
      if (res.ok) {
        setNewSession('');
        fetchSessions();
        showFeedback('ok', 'Rollover successful. Balances carried forward.');
      } else {
        showFeedback('err', json.message || 'Error creating rollover session');
      }
    } catch {
      showFeedback('err', 'Network error');
    } finally {
      setSessionCreating(false);
    }
  };

  // ── Set active session ────────────────────────────────────────────────────
  const handleSetActiveSession = async (id: number) => {
    if (!confirm('Switch active session? All dashboard data will reflect this session.')) return;
    setSessionActivating(id);
    try {
      const res  = await fetch(`/api/sessions/${id}`, { method: 'PATCH' });
      const json = await res.json();
      if (res.ok) {
        fetchSessions();
        showFeedback('ok', 'Active session updated successfully.');
      } else {
        showFeedback('err', json.message || `Error ${res.status}: ${json.error || 'Unknown'}`);
      }
    } catch (e: any) {
      showFeedback('err', 'Network error: ' + e.message);
    } finally {
      setSessionActivating(null);
    }
  };

  // ── Delete session ───────────────────────────────────────────────────────
  const handleDeleteSession = async (id: number) => {
    const confirmMsg = 'DELETE SESSION: This permanently wipes ALL transactions, orders, and ledger entries for this session. This CANNOT be undone. Are you absolutely sure?';
    if (!confirm(confirmMsg)) return;

    setSessionDeleting(id);
    try {
      const res  = await fetch(`/api/sessions/${id}?cascade=true`, { method: 'DELETE' });
      const json = await res.json();

      if (res.ok) {
        fetchSessions();
        showFeedback('ok', 'Session and all its data permanently wiped.');
      } else {
        showFeedback('err', json.message || `Error ${res.status}`);
      }
    } catch (e: any) {
      showFeedback('err', 'Network error: ' + e.message);
    } finally {
      setSessionDeleting(null);
    }
  };

  const tabs = [
    { key: 'general'     as const, label: 'General',         icon: Globe },
    { key: 'users'       as const, label: 'User Management', icon: Shield },
    { key: 'preferences' as const, label: 'Preferences',     icon: SettingsIcon },
  ];

  return (
    <div className="space-y-6 max-w-[1200px] mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-white mb-1">System Settings</h1>
        <p className="text-[#A0AEC0] text-sm">Configure school profile, manage users, and adjust system preferences.</p>
      </div>

      {/* Feedback banner */}
      {feedback && (
        <div className={`px-4 py-3 rounded-lg border text-sm font-medium animate-in fade-in slide-in-from-top-2 ${
          feedback.type === 'ok'
            ? 'bg-[#38A169]/10 border-[#38A169]/30 text-[#38A169]'
            : 'bg-red-500/10 border-red-500/30 text-red-400'
        }`}>
          {feedback.type === 'ok' ? '✓ ' : '✗ '}{feedback.msg}
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-[#2D3748]">
        {tabs.map(tab => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-6 py-3 text-sm font-semibold border-b-2 transition-colors ${
                activeTab === tab.key
                  ? 'border-[#C0392B] text-white'
                  : 'border-transparent text-[#A0AEC0] hover:text-white'
              }`}
            >
              <div className="flex items-center gap-2"><Icon className="w-4 h-4" /> {tab.label}</div>
            </button>
          );
        })}
      </div>

      {/* ═══════════════════════════════════════════════════════════ */}
      {/* General Tab                                                 */}
      {/* ═══════════════════════════════════════════════════════════ */}
      {activeTab === 'general' && (
        <div className="space-y-6">
          {/* School Profile */}
          <div className="bg-[#151A23] border border-[#2D3748] rounded-xl p-6 shadow-sm">
            <h2 className="text-base font-semibold text-white mb-6 flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#A0AEC0]" /> School Profile
            </h2>
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input label="School Name" defaultValue="GTIC Academy" />
                <Input label="School Code" defaultValue="GTIC-001" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input label="Contact Email" defaultValue="admin@gticacademy.com" type="email" />
                <Input label="Phone Number" defaultValue="+234 801 234 5678" />
              </div>
              <Input label="Address" defaultValue="123 Education Ave, Lagos, Nigeria" />
            </div>
            <div className="pt-6 mt-6 border-t border-[#2D3748] flex justify-end">
              <Button variant="primary" className="gap-2">
                <Save className="w-4 h-4" /> Save Changes
              </Button>
            </div>
          </div>

          {/* Academic Session Management */}
          <div className="bg-[#151A23] border border-[#2D3748] rounded-xl p-6 shadow-sm">
            <h2 className="text-base font-semibold text-white mb-6 flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#A0AEC0]" /> Academic Sessions
            </h2>

            {/* ── 1. Create New Session (direct) ── */}
            <div className="mb-6 p-4 bg-[#0E1217] border border-[#2D3748] rounded-lg">
              <label className="block text-xs font-semibold text-[#A0AEC0] mb-2">
                Create New Session
              </label>
              <div className="flex gap-2">
                <div className="flex-1">
                  <input
                    type="text"
                    placeholder="e.g. 2025/2026 First Term"
                    value={newDirectSession}
                    onChange={e => { setNewDirectSession(e.target.value); setCreateError(null); }}
                    onKeyDown={e => e.key === 'Enter' && handleCreateSession()}
                    className="w-full h-10 rounded-lg bg-[#151A23] border border-[#2D3748] px-3 text-sm text-white placeholder:text-[#555555] focus:outline-none focus:border-[#C0392B] transition-colors"
                  />
                </div>
                <Button
                  variant="primary"
                  className="h-10 px-5 gap-2 flex-shrink-0"
                  onClick={handleCreateSession}
                  disabled={creatingDirect}
                >
                  {creatingDirect
                    ? <Loader2 className="w-4 h-4 animate-spin" />
                    : <><Plus className="w-4 h-4" /> Create</>}
                </Button>
              </div>
              {createError && (
                <p className="mt-2 text-xs text-red-400 font-medium">{createError}</p>
              )}
              <p className="text-[10px] text-[#555555] mt-1.5">
                Balances are not carried over. Use Rollover below to carry forward wallet balances.
              </p>
            </div>

            {/* ── 2. Rollover ── */}
            <div className="mb-6 p-4 bg-[#0E1217] border border-[#2D3748] rounded-lg">
              <label className="block text-xs font-semibold text-[#A0AEC0] mb-2">
                Rollover to New Session (Carries Forward Balances)
              </label>
              <div className="flex gap-2">
                <div className="flex-1">
                  <input
                    type="text"
                    placeholder="YYYY/YYYY"
                    value={newSession}
                    onChange={e => setNewSession(e.target.value)}
                    className="w-full h-10 rounded-lg bg-[#151A23] border border-[#2D3748] px-3 text-sm text-white placeholder:text-[#555555] focus:outline-none focus:border-[#C0392B] transition-colors"
                  />
                </div>
                <Button
                  variant="outline"
                  className="h-10 px-5 gap-2 flex-shrink-0"
                  onClick={handleRolloverSession}
                  disabled={sessionCreating}
                >
                  {sessionCreating
                    ? <Loader2 className="w-4 h-4 animate-spin" />
                    : <><RefreshCcw className="w-4 h-4" /> Rollover</>}
                </Button>
              </div>
              <p className="text-[10px] text-[#555555] mt-1.5">
                Deactivates the current session and creates a new one, carrying forward all wallet balances.
              </p>
            </div>

            {/* ── 3. Session List ── */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <label className="block text-xs font-semibold text-[#A0AEC0]">
                  All Sessions ({sessions.length})
                </label>
                <button
                  onClick={fetchSessions}
                  className="p-1.5 rounded-md text-[#A0AEC0] hover:text-white hover:bg-[#1F2937] transition-colors"
                  title="Refresh sessions"
                >
                  <RefreshCcw className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="space-y-2">
                {sessions.length === 0 && (
                  <p className="text-sm text-[#555555] py-4 text-center">
                    No sessions found. Create one above.
                  </p>
                )}
                {sessions.map(s => (
                  <div
                    key={s.id}
                    className={`flex items-center justify-between p-3.5 rounded-lg border transition-all ${
                      s.is_active
                        ? 'bg-[#C0392B]/10 border-[#C0392B]/30'
                        : 'bg-[#0E1217] border-[#2D3748] hover:border-[#4A5568]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-2 h-2 rounded-full ${s.is_active ? 'bg-green-400 animate-pulse' : 'bg-[#555555]'}`} />
                      <div>
                        <span className="text-sm font-medium text-white">{s.name}</span>
                        <span className="ml-2 text-[10px] text-[#555555]">ID: {s.id}</span>
                      </div>
                      {s.is_active && <Badge variant="active">Active</Badge>}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-[#555555]">
                        {new Date(s.created_at).toLocaleDateString()}
                      </span>
                      {!s.is_active && (
                        <>
                          {/* Set Active */}
                          <button
                            onClick={() => handleSetActiveSession(s.id)}
                            disabled={sessionActivating === s.id}
                            className="p-1.5 rounded-md hover:bg-green-500/20 text-green-400 border border-green-500/20 transition-colors disabled:opacity-50"
                            title="Set as active session"
                          >
                            {sessionActivating === s.id
                              ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              : <CheckCircle2 className="w-3.5 h-3.5" />}
                          </button>
                          {/* Delete */}
                          <button
                            onClick={() => handleDeleteSession(s.id)}
                            disabled={sessionDeleting === s.id}
                            className="p-1.5 rounded-md hover:bg-red-500/20 text-red-500 border border-red-500/20 transition-colors disabled:opacity-50"
                            title="Delete session"
                          >
                            {sessionDeleting === s.id
                              ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              : <Trash2 className="w-3.5 h-3.5" />}
                          </button>
                        </>
                      )}
                      {s.is_active && (
                        <span className="text-[10px] text-[#38A169] font-semibold px-2 py-0.5 rounded bg-[#38A169]/10 border border-[#38A169]/20">
                          ACTIVE
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════ */}
      {/* Users Tab                                                   */}
      {/* ═══════════════════════════════════════════════════════════ */}
      {activeTab === 'users' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="text-base font-semibold text-white">System Users</h2>
            <Button variant="primary" className="gap-2" onClick={() => setShowAddUser(true)}>
              <Plus className="w-4 h-4" /> Add User
            </Button>
          </div>
          <div className="bg-[#151A23] border border-[#2D3748] rounded-xl shadow-sm overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>User</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Last Login</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-10 text-[#A0AEC0]">
                      No users found.
                    </TableCell>
                  </TableRow>
                )}
                {users.map(user => (
                  <TableRow key={user.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-orange-400 to-yellow-600 flex items-center justify-center flex-shrink-0">
                          <User className="w-4 h-4 text-white" />
                        </div>
                        <div>
                          <div className="font-medium text-white">{user.name}</div>
                          <div className="text-xs text-[#555555]">{user.email}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={user.role === 'admin' ? 'default' : 'active'}>
                        {user.role === 'admin' ? 'Admin' : 'Staff'}
                      </Badge>
                    </TableCell>
                    <TableCell><Badge variant="active">{user.status || 'Active'}</Badge></TableCell>
                    <TableCell className="text-[#A0AEC0]">{user.lastLogin || '—'}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button className="p-1.5 rounded-md hover:bg-[#1F2937] text-[#A0AEC0] border border-[#2D3748] transition-colors">
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button className="p-1.5 rounded-md hover:bg-red-500/20 text-red-500 border border-red-500/20 transition-colors">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════ */}
      {/* Preferences Tab                                             */}
      {/* ═══════════════════════════════════════════════════════════ */}
      {activeTab === 'preferences' && (
        <div className="space-y-6">
          <div className="bg-[#151A23] border border-[#2D3748] rounded-xl p-6 shadow-sm">
            <h2 className="text-base font-semibold text-white mb-6">System Preferences</h2>
            <div className="space-y-6">
              <div className="flex items-center justify-between p-4 border border-[#2D3748] rounded-lg bg-[#0E1217]">
                <div>
                  <h4 className="text-sm font-semibold text-white">Currency Format</h4>
                  <p className="text-xs text-[#555555]">Nigerian Naira (₦) with comma separators</p>
                </div>
                <Badge variant="active">₦ NGN</Badge>
              </div>
              <div className="flex items-center justify-between p-4 border border-[#2D3748] rounded-lg bg-[#0E1217]">
                <div>
                  <h4 className="text-sm font-semibold text-white">Low Stock Alert Threshold</h4>
                  <p className="text-xs text-[#555555]">Trigger alert when stock falls below this number</p>
                </div>
                <input
                  type="number"
                  defaultValue={10}
                  min={1}
                  className="w-20 h-10 rounded-lg bg-[#151A23] border border-[#2D3748] px-3 text-sm text-white text-center focus:outline-none focus:ring-1 focus:ring-[#C0392B]"
                />
              </div>
              <div className="flex items-center justify-between p-4 border border-[#2D3748] rounded-lg bg-[#0E1217]">
                <div>
                  <h4 className="text-sm font-semibold text-white">Auto Logout Timer</h4>
                  <p className="text-xs text-[#555555]">Automatically log out after inactivity</p>
                </div>
                <select className="h-10 rounded-lg bg-[#151A23] border border-[#2D3748] px-3 text-sm text-white focus:outline-none focus:ring-1 focus:ring-[#C0392B] appearance-none">
                  <option>15 minutes</option>
                  <option>30 minutes</option>
                  <option>1 hour</option>
                  <option>Never</option>
                </select>
              </div>
            </div>
            <div className="pt-6 mt-6 border-t border-[#2D3748] flex justify-end">
              <Button variant="primary" className="gap-2">
                <Save className="w-4 h-4" /> Save Preferences
              </Button>
            </div>
          </div>
        </div>
      )}

      <AddUserModal isOpen={showAddUser} onClose={() => setShowAddUser(false)} onSuccess={fetchUsers} />
    </div>
  );
}
