'use client';

import * as React from 'react';
import {
  Download, Search, FileText, ArrowRightLeft, TrendingUp,
  Users, Receipt, Wallet, Loader2,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency } from '@/lib/utils';
import { Input } from '@/components/ui/Input';

// ── CSV download helper ────────────────────────────────────────────────────
function downloadTransactionsCsv(txns: any[]) {
  const headers = [
    'Ref ID', 'Date', 'Student ID', 'Student Name', 'Type',
    'Status', 'Description', 'Performed By', 'Amount',
  ];
  const rows = txns.map((tx: any) => {
    const student = tx.wallets?.students;
    const name    = student ? `${student.first_name} ${student.last_name}` : 'Unknown';
    const sid     = student?.student_id ?? '';
    const typeLabel = tx.type === 'credit' ? 'Deposit' : tx.type === 'debit' ? 'Refund/Debit' : 'Purchase';
    return [
      `TX-${tx.id}`,
      new Date(tx.created_at).toLocaleString(),
      sid,
      `"${name}"`,
      typeLabel,
      tx.status ?? 'APPROVED',
      `"${(tx.reference_note ?? tx.reason ?? '').replace(/"/g, '""')}"`,
      tx.performed_by || 'System',
      tx.amount,
    ].join(',');
  });

  const csv  = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `transactions_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ReportsPage() {
  const [activeTab, setActiveTab] = React.useState<'transactions' | 'audit'>('transactions');
  const [txns, setTxns]           = React.useState<any[]>([]);
  const [audits, setAudits]       = React.useState<any[]>([]);
  const [studentCount, setStudentCount] = React.useState<number>(0);
  const [summary, setSummary]     = React.useState<any>({
    todays_deposits: 0,
    todays_purchases: 0,
    total_volume_today: 0,
    transaction_count_today: 0,
    deposit_count_today: 0,
    purchase_count_today: 0,
  });
  const [loading, setLoading]     = React.useState(true);
  const [exporting, setExporting] = React.useState(false);

  // Filter state
  const [search, setSearch]         = React.useState('');
  const [filterFrom, setFilterFrom] = React.useState('');
  const [filterTo, setFilterTo]     = React.useState('');
  const [filterType, setFilterType] = React.useState('');
  const [filterStatus, setFilterStatus] = React.useState('APPROVED'); // default: approved only

  // ── Initial data load ────────────────────────────────────────────────────
  React.useEffect(() => {
    async function fetchAll() {
      setLoading(true);
      try {
        // Use all_statuses=true so we can filter client-side by status dropdown
        const [txRes, auditRes, studentRes, summaryRes] = await Promise.all([
          fetch('/api/reports/transactions?all_statuses=true', { cache: 'no-store' }),
          fetch('/api/audit-logs?limit=50', { cache: 'no-store' }),
          fetch('/api/students', { cache: 'no-store' }),
          fetch('/api/reports/summary', { cache: 'no-store' }),
        ]);

        const [txData, auditData, studentData, summaryData] = await Promise.all([
          txRes.json(),
          auditRes.json(),
          studentRes.json(),
          summaryRes.json(),
        ]);

        if (txData.data)                           setTxns(txData.data);
        if (auditData.data?.logs)                  setAudits(auditData.data.logs);
        if (studentData.data)                      setStudentCount(studentData.data.length);
        if (summaryData.data)                      setSummary(summaryData.data);
      } catch {
        // Fail gracefully
      } finally {
        setLoading(false);
      }
    }
    fetchAll();
  }, []);

  // ── Apply filters to tx list ─────────────────────────────────────────────
  const [filteredTxns, setFilteredTxns] = React.useState<any[]>([]);
  React.useEffect(() => {
    let result = txns;

    // Status filter (default: APPROVED)
    if (filterStatus) result = result.filter(t => (t.status ?? 'APPROVED') === filterStatus);
    if (filterType)   result = result.filter(t => t.type === filterType);
    if (filterFrom)   result = result.filter(t => new Date(t.created_at) >= new Date(filterFrom));
    if (filterTo)     result = result.filter(t => new Date(t.created_at) <= new Date(filterTo + 'T23:59:59'));

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      result = result.filter(t => {
        const student = t.wallets?.students;
        const name = student ? `${student.first_name} ${student.last_name}`.toLowerCase() : '';
        const sid  = (student?.student_id ?? '').toLowerCase();
        const ref  = (t.reference_note ?? t.reason ?? '').toLowerCase();
        return name.includes(q) || sid.includes(q) || ref.includes(q);
      });
    }

    setFilteredTxns(result);
  }, [txns, search, filterFrom, filterTo, filterType, filterStatus]);

  const filteredAudits = React.useMemo(() => {
    if (!search) return audits;
    const q = search.toLowerCase();
    return audits.filter(
      a => a.action.toLowerCase().includes(q) || a.entity_table.toLowerCase().includes(q)
    );
  }, [audits, search]);

  // ── Export handler ────────────────────────────────────────────────────────
  const handleExport = async () => {
    setExporting(true);
    try {
      // Export the currently filtered data (respects status + type + date filters)
      downloadTransactionsCsv(filteredTxns);
    } catch {
      // ignore
    } finally {
      setExporting(false);
    }
  };

  // ── Stats ─────────────────────────────────────────────────────────────────
  const totalRevenue = txns.filter(t => t.type === 'purchase').reduce((s, t) => s + Number(t.amount), 0);
  const totalOrders  = txns.filter(t => t.type === 'purchase').length;

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">System Reports</h1>
          <p className="text-[#A0AEC0] text-sm">
            View transaction history, analytics, and security audit logs.
          </p>
        </div>
        <Button
          variant="outline"
          className="hidden sm:inline-flex items-center gap-2"
          onClick={handleExport}
          disabled={exporting || filteredTxns.length === 0}
        >
          {exporting
            ? <Loader2 className="w-4 h-4 animate-spin" />
            : <Download className="w-4 h-4" />}
          Export CSV
        </Button>
      </div>

      {/* Analytics Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#151A23] border border-[#2D3748] rounded-xl p-5 shadow-sm">
          <div className="flex justify-between items-start mb-3">
            <h3 className="text-xs font-semibold text-[#A0AEC0] uppercase tracking-wider">Today&apos;s Deposits</h3>
            <div className="p-2 bg-[#1F2937] text-green-400 rounded-lg">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-white">{formatCurrency(summary.todays_deposits)}</div>
          <div className="mt-2 text-xs font-medium text-[#38A169]">
            {summary.deposit_count_today ?? 0} deposit{(summary.deposit_count_today ?? 0) !== 1 ? 's' : ''} today
          </div>
        </div>

        <div className="bg-[#151A23] border border-[#2D3748] rounded-xl p-5 shadow-sm">
          <div className="flex justify-between items-start mb-3">
            <h3 className="text-xs font-semibold text-[#A0AEC0] uppercase tracking-wider">Today&apos;s Purchases</h3>
            <div className="p-2 bg-[#1F2937] text-red-400 rounded-lg">
              <Receipt className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-white">{formatCurrency(summary.todays_purchases)}</div>
          <div className="mt-2 text-xs font-medium text-white">
            {summary.purchase_count_today ?? 0} purchase{(summary.purchase_count_today ?? 0) !== 1 ? 's' : ''} today
          </div>
        </div>

        <div className="bg-[#151A23] border border-[#2D3748] rounded-xl p-5 shadow-sm">
          <div className="flex justify-between items-start mb-3">
            <h3 className="text-xs font-semibold text-[#A0AEC0] uppercase tracking-wider">Session Total Revenue</h3>
            <div className="p-2 bg-[#1F2937] text-blue-400 rounded-lg">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-white">{formatCurrency(totalRevenue)}</div>
          <div className="mt-2 text-xs font-medium text-[#A0AEC0]">{totalOrders} total orders</div>
        </div>

        <div className="bg-[#151A23] border border-[#2D3748] rounded-xl p-5 shadow-sm">
          <div className="flex justify-between items-start mb-3">
            <h3 className="text-xs font-semibold text-[#A0AEC0] uppercase tracking-wider">Active Students</h3>
            <div className="p-2 bg-[#1F2937] text-yellow-500 rounded-lg">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-white">{studentCount}</div>
          <div className="mt-2 text-xs font-medium text-[#A0AEC0]">Currently enrolled</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-[#2D3748]">
        <button
          onClick={() => setActiveTab('transactions')}
          className={`px-6 py-3 text-sm font-semibold border-b-2 transition-colors ${
            activeTab === 'transactions'
              ? 'border-[#C0392B] text-white'
              : 'border-transparent text-[#A0AEC0] hover:text-white'
          }`}
        >
          <div className="flex items-center gap-2">
            <ArrowRightLeft className="w-4 h-4" /> Transactions
          </div>
        </button>
        <button
          onClick={() => setActiveTab('audit')}
          className={`px-6 py-3 text-sm font-semibold border-b-2 transition-colors ${
            activeTab === 'audit'
              ? 'border-[#C0392B] text-white'
              : 'border-transparent text-[#A0AEC0] hover:text-white'
          }`}
        >
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4" /> Audit Logs
          </div>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-[#151A23] border border-[#2D3748] rounded-xl p-4 shadow-sm flex flex-wrap items-end gap-4">
        <div className="w-[180px]">
          <Input
            label="Start Date"
            type="date"
            value={filterFrom}
            onChange={e => setFilterFrom(e.target.value)}
          />
        </div>
        <div className="w-[180px]">
          <Input
            label="End Date"
            type="date"
            value={filterTo}
            onChange={e => setFilterTo(e.target.value)}
          />
        </div>
        {activeTab === 'transactions' && (
          <>
            <div className="w-[160px]">
              <label className="block text-xs font-semibold text-[#A0AEC0] mb-1.5">Status</label>
              <select
                value={filterStatus}
                onChange={e => setFilterStatus(e.target.value)}
                className="w-full h-10 rounded-lg bg-[#0E1217] border border-[#2D3748] px-3 text-sm text-white focus:outline-none focus:border-[#C0392B] appearance-none"
              >
                <option value="APPROVED">Approved</option>
                <option value="PENDING">Pending</option>
                <option value="REJECTED">Rejected</option>
              </select>
            </div>
            <div className="w-[160px]">
              <label className="block text-xs font-semibold text-[#A0AEC0] mb-1.5">Type</label>
              <select
                value={filterType}
                onChange={e => setFilterType(e.target.value)}
                className="w-full h-10 rounded-lg bg-[#0E1217] border border-[#2D3748] px-3 text-sm text-white focus:outline-none focus:border-[#C0392B] appearance-none"
              >
                <option value="">All Types</option>
                <option value="credit">Deposit</option>
                <option value="debit">Debit/Refund</option>
                <option value="purchase">Purchase</option>
              </select>
            </div>
          </>
        )}
        <div className="flex-1 min-w-[200px]">
          <label className="block text-xs font-semibold text-[#A0AEC0] mb-1.5">Search</label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#A0AEC0]" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={
                activeTab === 'transactions'
                  ? 'Student name, ID, or reference...'
                  : 'Action or table name...'
              }
              className="w-full bg-[#0E1217] border border-[#2D3748] rounded-lg pl-10 pr-4 h-10 text-sm text-white placeholder:text-[#555555] focus:outline-none focus:border-[#C0392B]"
            />
          </div>
        </div>
        <Button
          variant="outline"
          className="h-10"
          onClick={() => { setSearch(''); setFilterFrom(''); setFilterTo(''); setFilterType(''); setFilterStatus('APPROVED'); }}
        >
          Clear Filters
        </Button>
      </div>

      {/* Table Section */}
      <div className="bg-[#151A23] border border-[#2D3748] rounded-xl shadow-sm overflow-hidden flex flex-col">
        {activeTab === 'transactions' ? (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Ref ID</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Student</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Description</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-10">
                    <div className="flex items-center justify-center gap-2 text-[#A0AEC0]">
                      <Loader2 className="w-4 h-4 animate-spin" /> Loading transactions...
                    </div>
                  </TableCell>
                </TableRow>
              ) : filteredTxns.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-10 text-[#A0AEC0]">
                    No transactions found
                  </TableCell>
                </TableRow>
              ) : (
                filteredTxns.map((tx: any) => {
                  const student    = tx.wallets?.students;
                  const studentName = student
                    ? `${student.first_name} ${student.last_name}`
                    : 'Unknown';
                  const typeDisplay =
                    tx.type === 'credit'
                      ? 'Deposit'
                      : tx.type === 'debit'
                      ? 'Debit'
                      : 'Purchase';
                  const txStatus = tx.status ?? 'APPROVED';
                  return (
                    <TableRow key={tx.id}>
                      <TableCell className="text-[#A0AEC0] font-mono text-xs">TX-{tx.id}</TableCell>
                      <TableCell className="text-[#A0AEC0] whitespace-nowrap text-xs">
                        {new Date(tx.created_at).toLocaleString()}
                      </TableCell>
                      <TableCell className="font-medium text-white">{studentName}</TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            typeDisplay === 'Purchase'
                              ? 'default'
                              : typeDisplay === 'Deposit'
                              ? 'active'
                              : 'processed'
                          }
                        >
                          {typeDisplay}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full border ${
                            txStatus === 'APPROVED'
                              ? 'bg-[#38A169]/10 border-[#38A169]/30 text-[#38A169]'
                              : txStatus === 'PENDING'
                              ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                              : 'bg-red-500/10 border-red-500/30 text-red-400'
                          }`}
                        >
                          <span className="w-1.5 h-1.5 rounded-full inline-block bg-current" />
                          {txStatus === 'APPROVED' ? 'Approved'
                           : txStatus === 'PENDING'  ? 'Pending'
                           : 'Rejected'}
                        </span>
                      </TableCell>
                      <TableCell className="text-[#A0AEC0] text-xs max-w-[220px]">
                        <span
                          className="block truncate"
                          title={tx.reference_note || tx.reason || '—'}
                        >
                          {tx.reference_note || tx.reason || '—'}
                        </span>
                      </TableCell>
                      <TableCell
                        className={`text-right font-medium ${
                          typeDisplay === 'Purchase'
                            ? 'text-red-400'
                            : typeDisplay === 'Deposit'
                            ? 'text-[#38A169]'
                            : 'text-[#A0AEC0]'
                        }`}
                      >
                        {typeDisplay === 'Purchase'
                          ? `-${formatCurrency(tx.amount)}`
                          : `+${formatCurrency(tx.amount)}`}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        ) : (
          /* Audit Logs tab */
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>ID</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>User / Role</TableHead>
                <TableHead>Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-10">
                    <div className="flex items-center justify-center gap-2 text-[#A0AEC0]">
                      <Loader2 className="w-4 h-4 animate-spin" /> Loading audit logs...
                    </div>
                  </TableCell>
                </TableRow>
              ) : filteredAudits.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-10 text-[#A0AEC0]">
                    No audit logs found
                  </TableCell>
                </TableRow>
              ) : (
                filteredAudits.map((log: any) => (
                  <TableRow key={log.id}>
                    <TableCell className="text-[#A0AEC0] font-mono text-xs">{log.id}</TableCell>
                    <TableCell className="text-[#A0AEC0] whitespace-nowrap text-xs">
                      {new Date(log.created_at).toLocaleString()}
                    </TableCell>
                    <TableCell>
                      <span className="text-xs font-semibold px-2 py-1 rounded bg-[#1F2937] text-white border border-[#2D3748]">
                        {log.action}
                      </span>
                    </TableCell>
                    <TableCell className="text-[#A0AEC0] text-xs truncate max-w-[160px]">
                      {log.user_id}
                    </TableCell>
                    <TableCell className="text-white text-sm truncate max-w-[300px]">
                      {log.entity_table} (ID: {log.entity_id})
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
