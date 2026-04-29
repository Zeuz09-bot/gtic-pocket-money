'use client';

import { useState, useEffect, useCallback } from 'react';
import { Search, Filter, FileCheck2, CheckCircle2, XCircle } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';

interface Transaction {
  id: number;
  wallet_id: number;
  type: string;
  amount: number;
  reference_note: string;
  reason: string;
  performed_by: string;
  created_at: string;
  status: string;
  wallets?: {
    id: number;
    student_id: number;
    students?: {
      id: number;
      student_id: string;
      first_name: string;
      last_name: string;
      class_id: number;
      classes?: { name: string };
    };
  };
}

export default function ApprovalsPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('PENDING');
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [stats, setStats] = useState({ pending: 0, approved: 0, total_amount: 0 });
  const [confirmDialog, setConfirmDialog] = useState<{
    type: 'approve' | 'reject' | null;
    transaction: Transaction | null;
    rejectReason: string;
  }>({ type: null, transaction: null, rejectReason: '' });

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ status: statusFilter, limit: '50' });
      if (search) params.set('search', search);

      const res = await fetch(`/api/transactions/pending?${params}`);
      const json = await res.json();
      if (json.data) {
        const transactions = Array.isArray(json.data.transactions) ? json.data.transactions : [];
        setTransactions(transactions);
        // Calculate stats
        const pending = transactions.filter((t: Transaction) => t.status === 'PENDING') || [];
        setStats({
          pending: json.data.total || 0,
          approved: 0,
          total_amount: pending.reduce((sum: number, t: Transaction) => sum + Number(t.amount), 0),
        });
      }
    } catch (e) {
      console.error('Failed to fetch transactions:', e);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  // SSE connection for real-time updates
  useEffect(() => {
    if (statusFilter !== 'PENDING') return; // Only enable SSE for pending transactions

    let eventSource: EventSource | null = null;
    let retryTimeout: NodeJS.Timeout | null = null;

    const connectSSE = () => {
      try {
        eventSource = new EventSource('/api/wallet/stream');

        eventSource.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);

            if (data.type === 'new_transactions' && Array.isArray(data.data)) {
              // Add new transactions to the list
              setTransactions((prev) => {
                const newTxns = data.data.filter(
                  (newTx: Transaction) => !prev.some((existing) => existing.id === newTx.id)
                );
                return [...newTxns, ...prev];
              });

              // Update stats
              setStats((prev) => ({
                ...prev,
                pending: prev.pending + data.data.length,
                total_amount: prev.total_amount + data.data.reduce((sum: number, t: Transaction) => sum + Number(t.amount), 0),
              }));
            }
          } catch (error) {
            console.error('SSE parse error:', error);
          }
        };

        eventSource.onerror = (error) => {
          console.error('SSE error:', error);
          if (eventSource) {
            eventSource.close();
            eventSource = null;
          }
          // Retry after 10 seconds
          retryTimeout = setTimeout(connectSSE, 10000);
        };
      } catch (error) {
        console.error('Failed to establish SSE connection:', error);
      }
    };

    connectSSE();

    return () => {
      if (eventSource) eventSource.close();
      if (retryTimeout) clearTimeout(retryTimeout);
    };
  }, [statusFilter]);

  const handleApprove = async (txnId: number) => {
    const txn = transactions.find((t) => t.id === txnId);
    if (!txn) return;
    setConfirmDialog({ type: 'approve', transaction: txn, rejectReason: '' });
  };

  const handleReject = async (txnId: number) => {
    const txn = transactions.find((t) => t.id === txnId);
    if (!txn) return;
    setConfirmDialog({ type: 'reject', transaction: txn, rejectReason: '' });
  };

  const confirmApprove = async () => {
    if (!confirmDialog.transaction) return;
    setActionLoading(confirmDialog.transaction.id);
    try {
      const res = await fetch(`/api/transactions/${confirmDialog.transaction.id}/approve`, { method: 'POST' });
      if (res.ok) {
        setTransactions((prev) => prev.filter((t) => t.id !== confirmDialog.transaction!.id));
        setStats((prev) => ({ ...prev, pending: prev.pending - 1 }));
        setConfirmDialog({ type: null, transaction: null, rejectReason: '' });
      } else {
        const errorData = await res.json();
        alert(`Approval failed: ${errorData.message || res.statusText}`);
      }
    } catch (e: any) {
      console.error('Approve failed:', e);
      alert(`Approval failed: ${e.message}`);
    } finally {
      setActionLoading(null);
    }
  };

  const confirmReject = async () => {
    if (!confirmDialog.transaction) return;
    setActionLoading(confirmDialog.transaction.id);
    try {
      const res = await fetch(`/api/transactions/${confirmDialog.transaction.id}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: confirmDialog.rejectReason || 'Rejected by admin' }),
      });
      if (res.ok) {
        setTransactions((prev) => prev.filter((t) => t.id !== confirmDialog.transaction!.id));
        setStats((prev) => ({ ...prev, pending: prev.pending - 1 }));
        setConfirmDialog({ type: null, transaction: null, rejectReason: '' });
      } else {
        const errorData = await res.json();
        alert(`Rejection failed: ${errorData.message || res.statusText}`);
      }
    } catch (e: any) {
      console.error('Reject failed:', e);
      alert(`Rejection failed: ${e.message}`);
    } finally {
      setActionLoading(null);
    }
  };

  const formatAmount = (amount: number) =>
    new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(amount);

  const formatTime = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
  };

  const getInitials = (firstName?: string, lastName?: string) => {
    return `${(firstName || '')[0] || ''}${(lastName || '')[0] || ''}`.toUpperCase();
  };

  return (
    <>
      {/* Hero Card */}
      <div className="glass-panel admin-hero-card">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
          <div>
            <span className="admin-chip admin-chip-success mb-3 inline-flex">
              Approval queue first
            </span>
            <h2 className="text-[28px] font-semibold tracking-tight text-white" style={{ letterSpacing: '-0.03em' }}>
              {stats.pending} credit request{stats.pending !== 1 ? 's' : ''} need admin approval
            </h2>
            <p className="text-sm text-[#94a3b8] mt-1.5 max-w-[760px] leading-relaxed">
              Staff top-ups remain pending until approved here. Once approved, the wallet credit posts to the student account and the transaction ledger updates automatically.
            </p>
          </div>
          <div className="flex items-center gap-3 flex-shrink-0">
            <button className="admin-btn admin-btn-primary" onClick={fetchTransactions}>
              Refresh Queue
            </button>
          </div>
        </div>

        {/* Mini metrics */}
        <div className="admin-metrics-grid">
          <div className="admin-metric-card">
            <div className="text-xs text-[#94a3b8]">Pending requests</div>
            <div className="text-2xl font-semibold text-white" style={{ letterSpacing: '-0.02em' }}>
              {stats.pending}
            </div>
            <div className="text-xs text-[#94a3b8]">
              {formatAmount(stats.total_amount)} awaiting review
            </div>
          </div>
          <div className="admin-metric-card">
            <div className="text-xs text-[#94a3b8]">Approved today</div>
            <div className="text-2xl font-semibold text-white" style={{ letterSpacing: '-0.02em' }}>
              —
            </div>
            <div className="text-xs text-[#94a3b8]">Updated on approval</div>
          </div>
          <div className="admin-metric-card">
            <div className="text-xs text-[#94a3b8]">Flagged accounts</div>
            <div className="text-2xl font-semibold text-white" style={{ letterSpacing: '-0.02em' }}>
              —
            </div>
            <div className="text-xs text-[#94a3b8]">Duplicate or over-limit top-ups</div>
          </div>
        </div>
      </div>

      {/* Approval Queue Table */}
      <div className="glass-panel admin-queue-card">
        <div className="admin-section-title">
          <h2>Top-up approval queue</h2>
          <span className="text-xs text-[#94a3b8] whitespace-nowrap">Table workflow</span>
        </div>

        {/* Toolbar */}
        <div className="admin-toolbar">
          <div className="admin-toolbar-left">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8] pointer-events-none" />
              <input
                type="text"
                placeholder="Search student, staff, reference"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="admin-search-box pl-10"
                id="approval-search"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="admin-select"
              id="approval-status-filter"
            >
              <option value="PENDING">Status: Pending</option>
              <option value="APPROVED">Status: Approved</option>
              <option value="REJECTED">Status: Rejected</option>
            </select>
          </div>
          <div className="admin-toolbar-right">
            <button className="admin-btn admin-btn-secondary">
              <Filter className="w-4 h-4" />
              <span>Advanced filters</span>
            </button>
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div className="admin-loading">
            <div className="admin-spinner" />
          </div>
        ) : transactions.length === 0 ? (
          <div className="admin-empty">
            <FileCheck2 className="w-12 h-12 text-[#94a3b8]/40" />
            <p className="text-sm">
              {statusFilter === 'PENDING'
                ? 'No pending transactions — all clear!'
                : `No ${statusFilter.toLowerCase()} transactions found.`}
            </p>
          </div>
        ) : (
          <div className="admin-table-wrapper">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Wallet</th>
                  <th>Amount</th>
                  <th>Submitted</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((txn) => {
                  const student = (txn.wallets as any)?.students;
                  const className = student?.classes?.name || '—';
                  const studentName = student
                    ? `${student.first_name} ${student.last_name}`
                    : 'Unknown Student';
                  const studentId = student?.student_id || '—';

                  return (
                    <tr key={txn.id}>
                      <td>
                        <div className="admin-cell-user">
                          <div className="admin-avatar-initials">
                            {getInitials(student?.first_name, student?.last_name)}
                          </div>
                          <div className="admin-cell-meta">
                            <div className="admin-cell-name">{studentName}</div>
                            <div className="admin-cell-sub">{className} • {studentId}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="admin-chip admin-chip-info">Main student wallet</span>
                      </td>
                      <td className="admin-amount">{formatAmount(Number(txn.amount))}</td>
                      <td className="admin-text-muted admin-mono" style={{ fontSize: '13px' }}>
                        {formatTime(txn.created_at)}
                      </td>
                      <td>
                        <span className={`admin-chip ${
                          txn.status === 'PENDING' ? 'admin-chip-warning' :
                          txn.status === 'APPROVED' ? 'admin-chip-success' :
                          'admin-chip-danger'
                        }`}>
                          {txn.status === 'PENDING' ? 'Pending' :
                           txn.status === 'APPROVED' ? 'Approved' : 'Rejected'}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {txn.status === 'PENDING' && (
                          <div className="admin-approval-actions">
                            <button
                              className="admin-btn-inline admin-btn-reject"
                              onClick={() => handleReject(txn.id)}
                              disabled={actionLoading === txn.id}
                              id={`reject-${txn.id}`}
                            >
                              {actionLoading === txn.id ? '...' : 'Reject'}
                            </button>
                            <button
                              className="admin-btn-inline admin-btn-approve"
                              onClick={() => handleApprove(txn.id)}
                              disabled={actionLoading === txn.id}
                              id={`approve-${txn.id}`}
                            >
                              {actionLoading === txn.id ? '...' : 'Approve'}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Approve Confirmation Dialog */}
      <Modal
        isOpen={confirmDialog.type === 'approve'}
        onClose={() => setConfirmDialog({ type: null, transaction: null, rejectReason: '' })}
        title="Approve Topup Request"
        icon={<CheckCircle2 className="w-6 h-6 text-green-400" />}
        confirmText="Approve"
        onConfirm={confirmApprove}
        isLoading={actionLoading === confirmDialog.transaction?.id}
      >
        {confirmDialog.transaction && (
          <div className="space-y-3 text-left">
            <p className="text-white">Are you sure you want to approve this topup request?</p>
            <div className="bg-[#0E1217] border border-[#2D3748] rounded-lg p-3 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-[#A0AEC0]">Student</span>
                <span className="text-white">
                  {confirmDialog.transaction.wallets?.students
                    ? `${confirmDialog.transaction.wallets.students.first_name} ${confirmDialog.transaction.wallets.students.last_name}`
                    : 'Unknown'}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-[#A0AEC0]">Amount</span>
                <span className="text-white font-semibold">{formatAmount(Number(confirmDialog.transaction.amount))}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-[#A0AEC0]">Reference</span>
                <span className="text-white font-mono text-xs">{confirmDialog.transaction.reference_note}</span>
              </div>
            </div>
            <p className="text-[#718096] text-xs">The wallet balance will be credited immediately upon approval.</p>
          </div>
        )}
      </Modal>

      {/* Reject Confirmation Dialog */}
      <Modal
        isOpen={confirmDialog.type === 'reject'}
        onClose={() => setConfirmDialog({ type: null, transaction: null, rejectReason: '' })}
        title="Reject Topup Request"
        icon={<XCircle className="w-6 h-6 text-red-400" />}
        confirmText="Reject"
        onConfirm={confirmReject}
        isDestructive={true}
        isLoading={actionLoading === confirmDialog.transaction?.id}
      >
        {confirmDialog.transaction && (
          <div className="space-y-3 text-left">
            <p className="text-white">Are you sure you want to reject this topup request?</p>
            <div className="bg-[#0E1217] border border-[#2D3748] rounded-lg p-3 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-[#A0AEC0]">Student</span>
                <span className="text-white">
                  {confirmDialog.transaction.wallets?.students
                    ? `${confirmDialog.transaction.wallets.students.first_name} ${confirmDialog.transaction.wallets.students.last_name}`
                    : 'Unknown'}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-[#A0AEC0]">Amount</span>
                <span className="text-white font-semibold">{formatAmount(Number(confirmDialog.transaction.amount))}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-[#A0AEC0]">Reference</span>
                <span className="text-white font-mono text-xs">{confirmDialog.transaction.reference_note}</span>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-[#A0AEC0] mb-2">Rejection Reason (Optional)</label>
              <input
                type="text"
                value={confirmDialog.rejectReason}
                onChange={(e) => setConfirmDialog((prev) => ({ ...prev, rejectReason: e.target.value }))}
                placeholder="e.g., Invalid amount, duplicate request"
                className="w-full bg-[#0E1217] border border-[#2D3748] rounded-lg px-3 py-2 text-white text-sm placeholder:text-[#555555] focus:outline-none focus:border-[#C0392B]"
                maxLength={500}
              />
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
