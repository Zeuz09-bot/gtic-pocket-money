'use client';

import * as React from 'react';
import {
  Download, Filter, Plus, Search, GraduationCap, Loader2, Upload,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { SlideOver } from '@/components/ui/SlideOver';
import { StudentForm } from '@/components/forms/StudentForm';
import { TopUpModal } from '@/components/forms/TopUpModal';
import { EditStudentModal } from '@/components/forms/EditStudentModal';
import { PromoteDialog } from '@/components/forms/PromoteDialog';
import { BulkUploadModal } from '@/components/forms/BulkUploadModal';
import { StudentActionMenu } from '@/components/ui/StudentActionMenu';
import { formatCurrency } from '@/lib/utils';
import { useRouter } from 'next/navigation';

interface Student {
  id: number;
  student_id: string;
  first_name: string;
  last_name: string;
  status: string;
  class_id: number;
  classes: { name: string } | null;
  academic_sessions: { name: string } | null;
  wallets?: { id: number } | null;
}

// ── CSV export helper ────────────────────────────────────────────────────────
function downloadStudentsCsv(students: Student[], balances: Record<number, number>) {
  const headers = ['Student ID', 'First Name', 'Last Name', 'Class', 'Status', 'Balance'];
  const rows = students.map(s => [
    s.student_id,
    s.first_name,
    s.last_name,
    s.classes?.name ?? '',
    s.status,
    (balances[s.id] ?? 0).toFixed(2),
  ].join(','));
  const csv  = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `students_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function StudentsPage() {
  const router = useRouter();
  const [isPanelOpen, setIsPanelOpen]     = React.useState(false);
  const [topUpStudent, setTopUpStudent]   = React.useState<Student | null>(null);
  const [editStudent, setEditStudent]     = React.useState<Student | null>(null);
  const [showPromote, setShowPromote]     = React.useState(false);
  const [showBulkUpload, setShowBulkUpload] = React.useState(false);

  const [students, setStudents]           = React.useState<Student[]>([]);
  const [loading, setLoading]             = React.useState(true);
  // searchQuery is the COMMITTED value used for API fetch
  const [searchQuery, setSearchQuery]     = React.useState('');
  // inputValue is the live text-field value (avoids stale-closure bug)
  const [inputValue, setInputValue]       = React.useState('');
  const [statusFilter, setStatusFilter]   = React.useState('');
  const [walletBalances, setWalletBalances] = React.useState<Record<number, number>>({});
  const [exporting, setExporting]         = React.useState(false);

  // ── Fetch students from API ──────────────────────────────────────────────
  const fetchStudents = React.useCallback(async (search?: string, status?: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      const q = search !== undefined ? search : searchQuery;
      const s = status !== undefined ? status : statusFilter;
      if (q)      params.set('search', q);
      if (s)      params.set('status', s);
      params.set('limit', '500'); // Set high limit for dashboard view

      // Include wallets in query so we capture wallet IDs
      const res  = await fetch(`/api/students?${params.toString()}`);
      const json = await res.json();

      // Handle new paginated response format: { data: [...], total, page, limit }
      // or old format: { data: [...] }
      let studentData: Student[] = [];
      if (json.data?.data && Array.isArray(json.data.data)) {
        studentData = json.data.data;
      } else if (Array.isArray(json.data)) {
        studentData = json.data;
      }
      
      if (studentData.length > 0) {
        setStudents(studentData);
        // Batch-fetch wallet balances via the search endpoint (gets balance efficiently)
        fetchWalletBalances(studentData);
      }
    } catch {
      // Network error — keep previous state
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, statusFilter]);

  // ── Fetch wallet balances in batch ───────────────────────────────────────
  const fetchWalletBalances = async (studentList: Student[]) => {
    // Use the student's wallet ID directly from the student record if available,
    // otherwise fall back to the search endpoint.
    const entries: [number, number][] = await Promise.all(
      studentList.map(async (s) => {
        // The /api/students route includes wallets(id) in the select
        const walletId = (s as any).wallets?.id;
        if (!walletId) return [s.id, 0] as [number, number];
        try {
          const res  = await fetch(`/api/wallets/${walletId}/balance`);
          const json = await res.json();
          return [s.id, json.data?.balance ?? 0] as [number, number];
        } catch {
          return [s.id, 0] as [number, number];
        }
      })
    );
    setWalletBalances(Object.fromEntries(entries));
  };

  React.useEffect(() => {
    fetchStudents();
  // Run once on mount; subsequent calls are triggered by button or debounce
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Debounced search — avoids stale-closure by passing value directly ───
  const searchTimer = React.useRef<NodeJS.Timeout>();
  const handleInputChange = (val: string) => {
    setInputValue(val);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      setSearchQuery(val);
      fetchStudents(val, statusFilter);
    }, 400);
  };

  const handleApplyFilters = () => {
    setSearchQuery(inputValue);
    fetchStudents(inputValue, statusFilter);
  };

  // ── Export students list ─────────────────────────────────────────────────
  const handleExport = async () => {
    setExporting(true);
    try {
      downloadStudentsCsv(students, walletBalances);
    } finally {
      setExporting(false);
    }
  };

  // ── Archive handler ──────────────────────────────────────────────────────
  const handleArchive = async (student: Student) => {
    if (!confirm(`Archive ${student.first_name} ${student.last_name}?`)) return;
    try {
      const res = await fetch(`/api/students/${student.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'archived' }),
      });
      if (res.ok) fetchStudents();
    } catch {
      // error
    }
  };

  // ── Delete handler ───────────────────────────────────────────────────────
  const handleDelete = async (student: Student) => {
    if (!confirm(`PERMANENTLY DELETE ${student.first_name} ${student.last_name}? This cannot be undone.`)) return;
    try {
      const res = await fetch(`/api/students/${student.id}`, { method: 'DELETE' });
      if (res.ok) fetchStudents();
      else alert('Failed to delete student.');
    } catch {
      alert('Error occurred while deleting.');
    }
  };

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">Students &amp; Classes</h1>
          <p className="text-[#A0AEC0] text-sm hidden sm:block">
            Manage student profiles, class assignments, and wallet balances.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            className="hidden sm:inline-flex items-center gap-2"
            onClick={() => setShowPromote(true)}
          >
            <GraduationCap className="w-4 h-4" /> Promote
          </Button>
          <Button
            variant="outline"
            className="hidden sm:inline-flex items-center gap-2"
            onClick={() => setShowBulkUpload(true)}
          >
            <Upload className="w-4 h-4" /> Bulk Upload
          </Button>
          <Button
            variant="outline"
            className="hidden sm:inline-flex items-center gap-2"
            onClick={handleExport}
            disabled={exporting || students.length === 0}
          >
            {exporting
              ? <Loader2 className="w-4 h-4 animate-spin" />
              : <Download className="w-4 h-4" />}
            Export
          </Button>
          <Button
            variant="primary"
            className="items-center gap-2"
            onClick={() => setIsPanelOpen(true)}
          >
            <Plus className="w-4 h-4" /> Add Student
          </Button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-[#151A23] border border-[#2D3748] rounded-xl p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-96">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#A0AEC0]" />
          <input
            type="text"
            placeholder="Search students..."
            value={inputValue}
            onChange={e => handleInputChange(e.target.value)}
            className="w-full bg-[#0E1217] border border-[#2D3748] rounded-lg pl-10 pr-4 py-2 text-sm text-white placeholder:text-[#555555] focus:outline-none focus:border-[#C0392B] transition-colors"
          />
        </div>
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="bg-[#0E1217] border border-[#2D3748] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#C0392B] appearance-none"
          >
            <option value="">All Status</option>
            <option value="active">Active</option>
            <option value="graduated">Graduated</option>
            <option value="archived">Archived</option>
          </select>
          <Button
            variant="outline"
            className="items-center gap-2 flex-1 sm:flex-none"
            onClick={handleApplyFilters}
          >
            <Filter className="w-4 h-4" /> Apply
          </Button>
        </div>
      </div>

      {/* Table Section */}
      <div className="bg-[#151A23] border border-[#2D3748] rounded-xl shadow-sm overflow-hidden flex flex-col">
        {loading ? (
          <div className="flex items-center justify-center py-20 gap-3">
            <Loader2 className="w-6 h-6 text-[#C0392B] animate-spin" />
            <span className="text-[#A0AEC0]">Loading students...</span>
          </div>
        ) : students.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <p className="text-[#A0AEC0] font-medium mb-1">No students found</p>
            <p className="text-xs text-[#555555]">
              Try adjusting your search or add a new student.
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-[100px]">ID</TableHead>
                <TableHead>Student</TableHead>
                <TableHead>Class</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Balance</TableHead>
                <TableHead className="text-right w-[60px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {students.map(student => (
                <TableRow
                  key={student.id}
                  className="cursor-pointer group hover:bg-[#1A202C]/60"
                  onClick={() => router.push(`/students/${student.id}`)}
                >
                  <TableCell className="text-[#A0AEC0] font-medium">{student.student_id}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-orange-400 to-yellow-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                        {student.first_name?.[0]}{student.last_name?.[0]}
                      </div>
                      <div className="font-medium text-white">
                        {student.first_name} {student.last_name}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-[#A0AEC0]">{student.classes?.name ?? '—'}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        student.status === 'active'
                          ? 'active'
                          : student.status === 'graduated'
                          ? 'graduated'
                          : 'default'
                      }
                    >
                      {student.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-medium text-white">
                    {walletBalances[student.id] !== undefined
                      ? formatCurrency(walletBalances[student.id])
                      : '—'}
                  </TableCell>
                  <TableCell className="text-right">
                    <div
                      className="opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={e => e.stopPropagation()}
                    >
                      <StudentActionMenu
                        onViewProfile={() => router.push(`/students/${student.id}`)}
                        onTopUp={() => setTopUpStudent(student)}
                        onEdit={() => setEditStudent(student)}
                        onArchive={() => handleArchive(student)}
                        onDelete={() => handleDelete(student)}
                      />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {/* ── Add Student Panel ── */}
      <SlideOver isOpen={isPanelOpen} onClose={() => setIsPanelOpen(false)} title="Add New Student">
        <StudentForm onClose={() => setIsPanelOpen(false)} onSuccess={() => fetchStudents()} />
      </SlideOver>

      {/* ── Top Up Modal — pass walletId from student.wallets.id ── */}
      {topUpStudent && (
        <TopUpModal
          isOpen={true}
          onClose={() => setTopUpStudent(null)}
          studentName={`${topUpStudent.first_name} ${topUpStudent.last_name}`}
          walletId={(topUpStudent as any).wallets?.id ?? 0}
          currentBalance={formatCurrency(walletBalances[topUpStudent.id] ?? 0)}
          onSuccess={() => fetchStudents()}
        />
      )}

      {/* ── Edit Student Modal ── */}
      {editStudent && (
        <EditStudentModal
          isOpen={true}
          onClose={() => setEditStudent(null)}
          student={{
            id:        editStudent.id,
            firstName: editStudent.first_name,
            lastName:  editStudent.last_name,
            classId:   editStudent.class_id,
            className: editStudent.classes?.name ?? '',
            status:    editStudent.status,
          }}
          onSuccess={() => fetchStudents()}
        />
      )}

      {/* ── Promote Dialog ── */}
      <PromoteDialog
        isOpen={showPromote}
        onClose={() => setShowPromote(false)}
        onSuccess={() => fetchStudents()}
      />

      {/* ── Bulk Upload Modal ── */}
      <BulkUploadModal
        isOpen={showBulkUpload}
        onClose={() => setShowBulkUpload(false)}
        onSuccess={() => fetchStudents()}
      />
    </div>
  );
}
