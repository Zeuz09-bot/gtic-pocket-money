'use client';

import * as React from 'react';
import {
  ArrowLeft, Wallet, GraduationCap, ArrowRightLeft,
  Edit2, Download, Loader2,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/Table';
import { SlideOver } from '@/components/ui/SlideOver';
import { Modal } from '@/components/ui/Modal';
import { CreditDebitForm } from '@/components/forms/CreditDebitForm';
import { TopUpModal } from '@/components/forms/TopUpModal';
import { EditStudentModal } from '@/components/forms/EditStudentModal';
import { formatCurrency } from '@/lib/utils';
import { useRouter } from 'next/navigation';

// ── Helpers ────────────────────────────────────────────────────────────
function downloadCsv(rows: any[], filename: string) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const csv = [
    headers.join(','),
    ...rows.map((r) =>
      headers.map((h) => JSON.stringify(r[h] ?? '')).join(',')
    ),
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function StudentProfilePage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const { id } = params;

  const [panelType, setPanelType]     = React.useState<'credit' | 'debit' | null>(null);
  const [showGradModal, setShowGradModal] = React.useState(false);
  const [graduating, setGraduating]   = React.useState(false);
  const [showTopUp, setShowTopUp]     = React.useState(false);
  const [showEdit, setShowEdit]       = React.useState(false);
  const [exporting, setExporting]     = React.useState(false);

  const [studentData, setStudentData] = React.useState<any>(null);
  const [transactions, setTransactions] = React.useState<any[]>([]);
  const [loading, setLoading]         = React.useState(true);
  const [apiError, setApiError]       = React.useState<string | null>(null);

  // ── Fetch student + transaction history ───────────────────────────
  const fetchStudentData = React.useCallback(async () => {
    try {
      setLoading(true);
      setApiError(null);

      const res = await fetch(`/api/students/${id}`, { cache: 'no-store' });

      if (res.status === 404) {
        setApiError('Student not found (404)');
        setLoading(false);
        return;
      }
      if (!res.ok) {
        const errorJson = await res.json().catch(() => ({}));
        throw new Error(errorJson.message || `Server responded with ${res.status}`);
      }

      const json = await res.json();
      if (!json.data) {
        setApiError(json.message || 'Failed to load student data');
        return;
      }

      setStudentData(json.data);

      // Fetch tx history using the wallet id (not student id)
      const walletId = json.data.wallets?.id;
      if (walletId) {
        const historyRes = await fetch(`/api/wallets/${walletId}/history?limit=50`, {
          cache: 'no-store',
        });
        if (historyRes.ok) {
          const historyJson = await historyRes.json();
          if (historyJson.data) {
            const mappedTxs = historyJson.data.transactions.map((tx: any) => ({
              id: tx.id,
              type:
                tx.type === 'credit'
                  ? 'Credit'
                  : tx.type === 'debit'
                  ? 'Debit'
                  : 'Purchase',
              amount:
                tx.type === 'credit'
                  ? `+${formatCurrency(tx.amount)}`
                  : `-${formatCurrency(tx.amount)}`,
              rawAmount: tx.amount,
              rawType: tx.type,
              status: tx.status || 'APPROVED',
              time: new Date(tx.created_at).toLocaleString(),
              desc: tx.reference_note || tx.reason || 'Transaction',
            }));
            setTransactions(mappedTxs);
          }
        }
      }
    } catch (e: any) {
      setApiError(e.message || 'Fatal error during fetch');
    } finally {
      setLoading(false);
    }
  }, [id]);

  React.useEffect(() => {
    fetchStudentData();
  }, [fetchStudentData]);

  // ── Export student transactions as CSV ────────────────────────────
  const handleExportTransactions = async () => {
    setExporting(true);
    try {
      const walletId = studentData?.wallets?.id;
      if (!walletId) return;

      // Fetch ALL transactions (high limit)
      const res = await fetch(`/api/wallets/${walletId}/history?limit=1000`, {
        cache: 'no-store',
      });
      const json = await res.json();
      const txs  = json.data?.transactions ?? [];

      const rows = txs.map((tx: any) => ({
        ID:        tx.id,
        Date:      new Date(tx.created_at).toLocaleString(),
        Type:      tx.type,
        Amount:    tx.amount,
        Reference: tx.reference_note || tx.reason || '',
        OrderID:   tx.order_id ?? '',
      }));

      const slug = `${studentData.first_name}_${studentData.last_name}`.replace(/\s+/g, '_');
      downloadCsv(rows, `Transactions_${slug}.csv`);
    } finally {
      setExporting(false);
    }
  };

  // ── Graduate student ──────────────────────────────────────────────
  const handleGraduate = async () => {
    if (!studentData) return;
    setGraduating(true);
    try {
      const res = await fetch(`/api/students/${studentData.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'graduated' }),
      });
      if (res.ok) {
        setShowGradModal(false);
        // Refresh data to show updated status
        fetchStudentData();
      } else {
        const json = await res.json().catch(() => ({}));
        alert(json.message || 'Failed to mark as graduated');
      }
    } finally {
      setGraduating(false);
    }
  };

  // ── Render states ─────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex items-center justify-center p-32 gap-3 text-[#A0AEC0]">
        <Loader2 className="w-6 h-6 animate-spin" /> Loading student profile...
      </div>
    );
  }

  if (apiError) {
    return (
      <div className="flex flex-col items-center justify-center p-32">
        <div className="text-red-500 font-bold mb-4">Error loading profile!</div>
        <div className="text-white bg-[#151A23] p-4 rounded border border-red-500/20">
          {apiError}
        </div>
        <Button variant="outline" className="mt-6" onClick={() => router.back()}>
          Go Back
        </Button>
      </div>
    );
  }

  if (!studentData) {
    return (
      <div className="flex items-center justify-center p-32 text-[#A0AEC0]">
        Student profile not found.
      </div>
    );
  }

  // Resolved values
  const walletId    = studentData.wallets?.id as number;
  const balance     = studentData.wallets?.balance ?? 0;
  const isSS3       = studentData.classes?.name === 'SS3' || studentData.classes?.name === 'SS 3';
  const isActive    = studentData.status === 'active';

  const student = {
    id:        studentData.id,
    studentId: studentData.student_id,
    firstName: studentData.first_name,
    lastName:  studentData.last_name,
    classId:   studentData.class_id,
    className: studentData.classes?.name || '',
    status:
      studentData.status === 'active'
        ? 'Active'
        : studentData.status === 'graduated'
        ? 'Graduated'
        : 'Archived',
    balance,
  };

  return (
    <div className="space-y-6 max-w-[1200px] mx-auto">
      {/* ── Header ── */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.back()}
            className="p-2 rounded-lg bg-[#151A23] border border-[#2D3748] text-[#A0AEC0] hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-white leading-tight">Student Profile</h1>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {/* Download individual student transactions */}
          <Button
            variant="outline"
            size="sm"
            className="gap-2"
            onClick={handleExportTransactions}
            disabled={exporting || !walletId}
          >
            {exporting
              ? <Loader2 className="w-4 h-4 animate-spin" />
              : <Download className="w-4 h-4" />}
            Export Transactions
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="gap-2"
            onClick={() => setShowEdit(true)}
          >
            <Edit2 className="w-4 h-4" /> Edit
          </Button>
          <Button
            variant="primary"
            size="sm"
            className="gap-2"
            onClick={() => setShowTopUp(true)}
            disabled={!walletId}
          >
            <Wallet className="w-4 h-4" /> Top Up
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* ── Left column ── */}
        <div className="space-y-6">
          {/* Profile card */}
          <div className="bg-[#151A23] border border-[#2D3748] rounded-xl p-6 shadow-sm flex flex-col items-center text-center relative">
            <Badge
              variant={student.status === 'Active' ? 'active' : student.status === 'Graduated' ? 'graduated' : 'default'}
              className="absolute top-4 right-4 !px-3 !py-1"
            >
              {student.status}
            </Badge>

            <div className="w-24 h-24 rounded-full bg-gradient-to-tr from-orange-400 to-yellow-600 mb-4 shadow-lg border-4 border-[#0E1217] flex items-center justify-center text-2xl font-bold text-white">
              {student.firstName?.[0]}{student.lastName?.[0]}
            </div>
            <h2 className="text-xl font-bold text-white mb-1">
              {student.firstName} {student.lastName}
            </h2>
            <p className="text-sm font-medium text-[#A0AEC0]">
              {student.studentId} • {student.className}
            </p>

            {/* Graduation button — only for active SS3 students */}
            {isSS3 && isActive && (
              <Button
                variant="outline"
                size="sm"
                className="mt-6 w-full flex items-center justify-center gap-2 border-blue-500/30 text-blue-400 hover:bg-blue-500/10"
                onClick={() => setShowGradModal(true)}
              >
                <GraduationCap className="w-4 h-4" />
                Mark as Graduated
              </Button>
            )}
          </div>

          {/* Wallet card */}
          <div className="bg-[#151A23] border border-[#2D3748] rounded-xl p-6 shadow-sm">
            <h3 className="text-sm font-semibold text-[#A0AEC0] flex items-center gap-2 mb-4">
              <Wallet className="w-4 h-4" /> Current Balance
            </h3>
            <div className="text-4xl font-extrabold text-white mb-6">
              {formatCurrency(balance)}
            </div>

            {walletId ? (
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => setPanelType('credit')}
                >
                  Credit
                </Button>
                <Button
                  variant="outline"
                  className="flex-1 text-[#A0AEC0]"
                  onClick={() => setPanelType('debit')}
                >
                  Debit
                </Button>
              </div>
            ) : (
              <p className="text-xs text-red-400">No wallet found for this student.</p>
            )}
          </div>
        </div>

        {/* ── Right column: Transactions ── */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-[#151A23] border border-[#2D3748] rounded-xl shadow-sm overflow-hidden flex flex-col h-full">
            <div className="p-6 border-b border-[#2D3748] flex items-center justify-between">
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <ArrowRightLeft className="w-4 h-4 text-[#A0AEC0]" /> Transaction History
              </h2>
              <span className="text-xs text-[#555555]">
                {transactions.length} record{transactions.length !== 1 ? 's' : ''} (current session)
              </span>
            </div>
            <div className="overflow-x-auto flex-1">
              {transactions.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <ArrowRightLeft className="w-8 h-8 text-[#2D3748] mb-3" />
                  <p className="text-[#A0AEC0] text-sm font-medium">No transactions yet</p>
                  <p className="text-xs text-[#555555] mt-1">
                    Transactions for this session will appear here.
                  </p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Type / Description</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transactions.map((tx) => (
                      <TableRow key={tx.id}>
                        <TableCell>
                          <div className="font-medium text-white">{tx.type}</div>
                          <div className="text-xs text-[#A0AEC0]">{tx.desc}</div>
                        </TableCell>
                        <TableCell
                          className={
                            tx.rawType === 'credit'
                              ? 'text-[#38A169] font-semibold'
                              : 'text-red-400 font-semibold'
                          }
                        >
                          {tx.amount}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              tx.status === 'PENDING'
                                ? 'default'
                                : tx.status === 'APPROVED'
                                ? 'active'
                                : 'default'
                            }
                            className={
                              tx.status === 'PENDING'
                                ? 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30'
                                : tx.status === 'APPROVED'
                                ? 'bg-green-500/20 text-green-400 border-green-500/30'
                                : 'bg-red-500/20 text-red-400 border-red-500/30'
                            }
                          >
                            {tx.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right text-[#A0AEC0] text-sm whitespace-nowrap">
                          {tx.time}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── Credit / Debit SlideOver ── */}
      <SlideOver
        isOpen={panelType !== null}
        onClose={() => setPanelType(null)}
        title={panelType === 'credit' ? 'Credit Wallet' : 'Debit Wallet'}
      >
        {panelType && walletId && (
          <CreditDebitForm
            type={panelType}
            walletId={walletId}
            currentBalance={balance}
            onClose={() => setPanelType(null)}
            onSuccess={fetchStudentData}
          />
        )}
      </SlideOver>

      {/* ── Top Up Modal ── */}
      {walletId && (
        <TopUpModal
          isOpen={showTopUp}
          onClose={() => setShowTopUp(false)}
          onSuccess={fetchStudentData}
          studentName={`${student.firstName} ${student.lastName}`}
          walletId={walletId}
          currentBalance={formatCurrency(balance)}
        />
      )}

      {/* ── Edit Student Modal ── */}
      <EditStudentModal
        isOpen={showEdit}
        onClose={() => setShowEdit(false)}
        onSuccess={fetchStudentData}
        student={student}
      />

      {/* ── Graduation Confirmation Modal ── */}
      <Modal
        isOpen={showGradModal}
        onClose={() => setShowGradModal(false)}
        title="Graduate Student"
        confirmText={graduating ? 'Graduating...' : 'Confirm Graduation'}
        onConfirm={handleGraduate}
        isDestructive={false}
        icon={<GraduationCap className="w-6 h-6 text-blue-400" />}
      >
        <p>
          You are about to permanently mark{' '}
          <strong>
            {student.firstName} {student.lastName}
          </strong>{' '}
          as <strong>Graduated</strong>.
        </p>
        <p className="mt-2 text-sm text-[#A0AEC0]">
          Their wallet will be preserved and they will no longer appear in active student lists.
        </p>
      </Modal>
    </div>
  );
}
