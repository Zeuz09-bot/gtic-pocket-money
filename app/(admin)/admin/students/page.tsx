'use client';

import { useState, useEffect, useCallback } from 'react';
import { Search, Filter, ChevronLeft, ChevronRight, MoreVertical, GraduationCap, Trash2, Pencil } from 'lucide-react';

interface Student {
  id: number;
  student_id: string;
  first_name: string;
  last_name: string;
  status: string;
  notes: string;
  class_id: number;
  classes?: { name: string };
  wallets?: { id: number; is_frozen: boolean }[];
}

export default function StudentsPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [walletBalances, setWalletBalances] = useState<Record<number, number>>({});
  const [editStudent, setEditStudent] = useState<Student | null>(null);
  const [saving, setSaving] = useState(false);
  const limit = 10;

  const fetchWalletBalances = async (studentList: Student[]) => {
    const entries: [number, number][] = await Promise.all(
      studentList.map(async (s) => {
        const walletId = s.wallets?.[0]?.id;
        if (!walletId) return [s.id, 0] as [number, number];
        try {
          const res = await fetch(`/api/wallets/${walletId}/balance`);
          const json = await res.json();
          return [s.id, json.data?.balance ?? json.balance ?? 0] as [number, number];
        } catch {
          return [s.id, 0] as [number, number];
        }
      })
    );
    setWalletBalances(Object.fromEntries(entries));
  };

  const fetchStudents = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (search) params.set('search', search);

      // Use existing students API
      const res = await fetch(`/api/students?${params}`);
      const json = await res.json();
      if (json.data) {
        const studentData = Array.isArray(json.data) ? json.data : json.data.students || [];
        setStudents(studentData);
        setTotal(json.data.total || studentData.length);
        // Fetch wallet balances
        fetchWalletBalances(studentData);
      }
    } catch (e) {
      console.error('Failed to fetch students:', e);
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  const filteredStudents = Array.isArray(students) ? students.filter((s) => {
    const matchesClass = classFilter === 'all' || s.classes?.name === classFilter;
    return matchesClass;
  }) : [];

  const handleEdit = (student: Student) => {
    setEditStudent(student);
  };

  const handleDelete = async (student: Student) => {
    if (!confirm(`Are you sure you want to delete ${student.first_name} ${student.last_name}? This action cannot be undone.`)) return;

    setSaving(true);
    try {
      const res = await fetch(`/api/students/${student.id}`, { method: 'DELETE' });
      if (res.ok) {
        fetchStudents();
      } else {
        alert('Failed to delete student');
      }
    } catch {
      alert('Error deleting student');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editStudent) return;

    setSaving(true);
    try {
      const res = await fetch(`/api/students/${editStudent.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: editStudent.status }),
      });

      if (res.ok) {
        setEditStudent(null);
        fetchStudents();
      } else {
        alert('Failed to update student');
      }
    } catch {
      alert('Error updating student');
    } finally {
      setSaving(false);
    }
  };



  const getInitials = (firstName: string, lastName: string) =>
    `${(firstName || '')[0] || ''}${(lastName || '')[0] || ''}`.toUpperCase();

  const getStatusChip = (student: Student) => {
    const wallet = student.wallets?.[0];
    if (wallet?.is_frozen) return { label: 'Frozen', class: 'admin-chip-muted' };
    if (student.status === 'active') return { label: 'Active', class: 'admin-chip-success' };
    if (student.status === 'graduated') return { label: 'Graduated', class: 'admin-chip-info' };
    return { label: 'Archived', class: 'admin-chip-muted' };
  };

  const totalPages = Math.ceil(total / limit);

  return (
    <>
      {/* Mini Metrics */}
      <div className="admin-metrics-grid">
        <div className="glass-panel" style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div className="text-[13px] text-[#94a3b8]">Total Active Students</div>
          <div className="text-[28px] font-semibold text-white" style={{ letterSpacing: '-0.02em' }}>
            {total.toLocaleString()}
          </div>
          <div className="text-[13px] text-[#94a3b8]">Across all classes</div>
        </div>
        <div className="glass-panel" style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div className="text-[13px] text-[#94a3b8]">Total Managed Funds</div>
          <div className="text-[28px] font-semibold text-white" style={{ letterSpacing: '-0.02em' }}>
            —
          </div>
          <div className="text-[13px] text-[#94a3b8]">Current combined balance</div>
        </div>
        <div className="glass-panel" style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div className="text-[13px] text-[#94a3b8]">Low Balance Alerts</div>
          <div className="text-[28px] font-semibold" style={{ letterSpacing: '-0.02em', color: '#fef3c7' }}>
            —
          </div>
          <div className="text-[13px] text-[#94a3b8]">Students below ₦1,000</div>
        </div>
      </div>

      {/* Student Directory */}
      <div className="glass-panel admin-queue-card" style={{ flex: 1 }}>
        <div className="admin-section-title">
          <h2>Student Directory</h2>
        </div>

        {/* Toolbar */}
        <div className="admin-toolbar">
          <div className="admin-toolbar-left">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8] pointer-events-none" />
              <input
                type="text"
                placeholder="Search by name or ID..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                className="admin-search-box pl-10"
                id="student-search"
              />
            </div>
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="admin-select"
              id="student-class-filter"
            >
              <option value="all">Class: All Classes</option>
              <option value="JSS1">JSS1</option>
              <option value="JSS2">JSS2</option>
              <option value="JSS3">JSS3</option>
              <option value="SS1">SS1</option>
              <option value="SS2">SS2</option>
              <option value="SS3">SS3</option>
            </select>
          </div>
          <div className="admin-toolbar-right">
            <button className="admin-btn admin-btn-secondary">
              <Filter className="w-4 h-4" />
              <span>More filters</span>
            </button>
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div className="admin-loading">
            <div className="admin-spinner" />
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="admin-empty">
            <GraduationCap className="w-12 h-12 text-[#94a3b8]/40" />
            <p className="text-sm">No students found.</p>
          </div>
        ) : (
          <div className="admin-table-wrapper">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Student Profile</th>
                  <th>Class & ID</th>
                  <th>Wallet Balance</th>
                  <th>Status</th>
                  <th>Last Activity</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((student) => {
                  const statusInfo = getStatusChip(student);
                  return (
                    <tr key={student.id}>
                      <td>
                        <div className="admin-cell-user">
                          <div className="admin-avatar-initials">
                            {getInitials(student.first_name, student.last_name)}
                          </div>
                          <div className="admin-cell-meta">
                            <div className="admin-cell-name">
                              {student.first_name} {student.last_name}
                            </div>
                            <div className="admin-cell-sub">
                              {student.notes || '—'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="admin-cell-meta">
                          <div className="admin-cell-name">{student.classes?.name || '—'}</div>
                          <div className="admin-cell-sub admin-mono">{student.student_id}</div>
                        </div>
                      </td>
                      <td className="admin-amount">
                        {walletBalances[student.id] !== undefined
                          ? `₦${walletBalances[student.id].toLocaleString()}`
                          : '—'}
                      </td>
                      <td>
                        <span className={`admin-chip ${statusInfo.class}`}>
                          {statusInfo.label}
                        </span>
                      </td>
                      <td className="admin-text-muted admin-mono" style={{ fontSize: '13px' }}>
                        —
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px' }}>
                          <button
                            className="admin-btn admin-btn-secondary"
                            style={{ minHeight: '32px', padding: '0 12px', fontSize: '12px' }}
                            onClick={() => window.location.href = `/dashboard/students/${student.id}`}
                          >
                            View Profile
                          </button>
                          <button className="admin-btn-icon" onClick={() => handleEdit(student)}>
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button className="admin-btn-icon" onClick={() => handleDelete(student)}>
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="admin-pagination">
            <span className="text-[13px] text-[#94a3b8]">
              Showing {(page - 1) * limit + 1} to {Math.min(page * limit, total)} of {total.toLocaleString()} entries
            </span>
            <div className="admin-page-controls">
              <button
                className="admin-page-btn"
                onClick={() => setPage(Math.max(1, page - 1))}
                disabled={page === 1}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              {Array.from({ length: Math.min(3, totalPages) }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  className={`admin-page-btn ${p === page ? 'admin-page-btn-active' : ''}`}
                  onClick={() => setPage(p)}
                >
                  {p}
                </button>
              ))}
              {totalPages > 4 && <span className="text-[#94a3b8] mx-1">...</span>}
              {totalPages > 3 && (
                <button
                  className={`admin-page-btn ${page === totalPages ? 'admin-page-btn-active' : ''}`}
                  onClick={() => setPage(totalPages)}
                >
                  {totalPages}
                </button>
              )}
              <button
                className="admin-page-btn"
                onClick={() => setPage(Math.min(totalPages, page + 1))}
                disabled={page === totalPages}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {editStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-[#151A23] border border-[#2D3748] rounded-xl p-6 w-full max-w-md shadow-2xl">
            <h2 className="text-xl font-semibold text-white mb-4">Edit Student Status</h2>
            <form onSubmit={handleSave}>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm text-[#94a3b8] mb-2">Name</label>
                  <input
                    type="text"
                    value={`${editStudent.first_name} ${editStudent.last_name}`}
                    disabled
                    className="w-full bg-[#0E1217] border border-[#2D3748] rounded-lg px-4 py-2 text-white text-sm opacity-50"
                  />
                </div>
                <div>
                  <label className="block text-sm text-[#94a3b8] mb-2">Student ID</label>
                  <input
                    type="text"
                    value={editStudent.student_id}
                    disabled
                    className="w-full bg-[#0E1217] border border-[#2D3748] rounded-lg px-4 py-2 text-white text-sm opacity-50"
                  />
                </div>
                <div>
                  <label className="block text-sm text-[#94a3b8] mb-2">Status</label>
                  <select
                    value={editStudent.status}
                    onChange={(e) => {
                      setEditStudent({ ...editStudent, status: e.target.value });
                    }}
                    className="w-full bg-[#0E1217] border border-[#2D3748] rounded-lg px-4 py-2 text-white text-sm focus:outline-none focus:border-[#C0392B]"
                  >
                    <option value="active">Active</option>
                    <option value="graduated">Graduated</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
              </div>
              <div className="flex gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setEditStudent(null)}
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
    </>
  );
}
