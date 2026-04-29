'use client';

import * as React from 'react';
import { Download, Search, ArrowLeft, ArrowRightLeft, Receipt, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { formatCurrency } from '@/lib/utils';
import { useRouter } from 'next/navigation';

export default function TransactionsLedgerPage() {
  const router = useRouter();

  const [transactions, setTransactions] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search] = React.useState('');
  const [typeFilter] = React.useState('All Types');
  const [startDate] = React.useState('');
  const [endDate] = React.useState('');
  const [summary, setSummary] = React.useState({
    todaysDeposits: 0,
    todaysPurchases: 0,
    totalTransactionsToday: 0,
  });

  const fetchTransactions = React.useCallback(async () => {
    setLoading(true);
    try {
      const url = new URL('/api/reports/transactions', window.location.origin);
      if (typeFilter !== 'All Types') url.searchParams.set('type', typeFilter.toLowerCase());
      if (startDate) url.searchParams.set('from', startDate);
      if (endDate) url.searchParams.set('to', endDate);
      
      
      const [txRes, summaryRes] = await Promise.all([
        fetch(url.toString(), { cache: 'no-store' }),
        fetch('/api/reports/summary', { cache: 'no-store' })
      ]);
      
      const json = await txRes.json();
      if (json.data) setTransactions(json.data);

      const summaryJson = await summaryRes.json();
      if (summaryJson.data) {
        setSummary({
          todaysDeposits: summaryJson.data.todays_deposits ?? 0,
          todaysPurchases: summaryJson.data.todays_purchases ?? 0,
          totalTransactionsToday: summaryJson.data.transaction_count_today ?? 0,
        });
      }
    } catch {
      // error
    } finally {
      setLoading(false);
    }
  }, [typeFilter, startDate, endDate]);

  React.useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  const handleExportCSV = () => {
    const url = new URL('/api/reports/transactions', window.location.origin);
    url.searchParams.set('export', 'csv');
    if (typeFilter !== 'All Types') url.searchParams.set('type', typeFilter.toLowerCase());
    if (startDate) url.searchParams.set('from', startDate);
    if (endDate) url.searchParams.set('to', endDate);
    window.open(url.toString(), '_blank');
  };

  const filteredTransactions = transactions.filter(tx => {
    if (!search) return true;
    const q = search.toLowerCase();
    const studentName = tx.wallets?.students ? `${tx.wallets.students.first_name} ${tx.wallets.students.last_name}`.toLowerCase() : '';
    const sid = tx.wallets?.students?.student_id?.toLowerCase() || '';
    const ref = tx.id.toString().toLowerCase();
    return studentName.includes(q) || sid.includes(q) || ref.includes(q);
  });

  const mapType = (t: string) => t === 'credit' ? 'Deposit' : t === 'debit' ? 'Refund' : 'Purchase';


  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <button 
            onClick={() => router.back()}
            className="p-2 rounded-lg bg-[#151A23] border border-[#2D3748] text-[#A0AEC0] hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-white mb-1">Transactions Ledger</h1>
            <p className="text-[#A0AEC0] text-sm">Complete record of all financial transactions.</p>
          </div>
        </div>
        <Button variant="outline" className="hidden sm:inline-flex items-center gap-2" onClick={handleExportCSV}>
          <Download className="w-4 h-4" /> Export CSV
        </Button>
      </div>

      {/* Summary Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[#151A23] border border-[#2D3748] rounded-xl p-5 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-[#1F2937] text-green-400 rounded-lg">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-xs font-semibold text-[#A0AEC0]">Today&apos;s Deposits</h3>
            <div className="font-bold text-xl text-white mt-1">{formatCurrency(summary.todaysDeposits)}</div>
          </div>
        </div>
        <div className="bg-[#151A23] border border-[#2D3748] rounded-xl p-5 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-[#1F2937] text-red-400 rounded-lg">
            <Receipt className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-xs font-semibold text-[#A0AEC0]">Today&apos;s Purchases</h3>
            <div className="font-bold text-xl text-white mt-1">{formatCurrency(summary.todaysPurchases)}</div>
          </div>
        </div>
        <div className="bg-[#151A23] border border-[#2D3748] rounded-xl p-5 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-[#1F2937] text-blue-400 rounded-lg">
            <ArrowRightLeft className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-xs font-semibold text-[#A0AEC0]">Total Transactions Today</h3>
            <div className="font-bold text-xl text-white mt-1">{summary.totalTransactionsToday}</div>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-[#151A23] border border-[#2D3748] rounded-xl p-4 shadow-sm flex flex-wrap items-end gap-4">
        <div className="w-[180px]">
          <Input label="Start Date" type="date" className="h-10" />
        </div>
        <div className="w-[180px]">
          <Input label="End Date" type="date" className="h-10" />
        </div>
        <div className="w-[150px]">
          <label className="block text-xs font-semibold text-[#A0AEC0] mb-1.5">Type</label>
          <select className="flex h-10 w-full rounded-lg bg-[#0E1217] border border-[#2D3748] px-3 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-[#C0392B] appearance-none">
            <option>All Types</option>
            <option>Purchase</option>
            <option>Deposit</option>
            <option>Refund</option>
          </select>
        </div>
        <div className="flex-1 min-w-[200px]">
          <label className="block text-xs font-semibold text-[#A0AEC0] mb-1.5">Search</label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#A0AEC0]" />
            <input 
              type="text" 
              placeholder="Search student, ref ID..."
              className="w-full bg-[#0E1217] border border-[#2D3748] rounded-lg pl-10 pr-4 h-10 text-sm text-white placeholder:text-[#555555] focus:outline-none focus:border-[#C0392B]"
            />
          </div>
        </div>
        <Button variant="primary" className="h-10">Apply</Button>
      </div>

      {/* Full Ledger Table */}
      <div className="bg-[#151A23] border border-[#2D3748] rounded-xl shadow-sm overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Ref ID</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Student</TableHead>
              <TableHead>Class</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Description</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead className="text-right">Post-Balance</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-10 text-[#A0AEC0]">Loading transactions...</TableCell>
              </TableRow>
            ) : filteredTransactions.map((tx: any) => {
              const studentName = tx.wallets?.students ? `${tx.wallets.students.first_name} ${tx.wallets.students.last_name}` : 'Unknown';
              const displayType = mapType(tx.type);
              
              return (
              <TableRow key={tx.id}>
                <TableCell className="text-[#A0AEC0] font-mono text-xs">TX-{tx.id}</TableCell>
                <TableCell className="text-[#A0AEC0] whitespace-nowrap text-xs">
                  {new Date(tx.created_at).toLocaleString()}
                </TableCell>
                <TableCell className="font-medium text-white">{studentName}</TableCell>
                <TableCell className="text-[#A0AEC0]">{tx.wallets?.students?.student_id || ''}</TableCell>
                <TableCell>
                  <Badge variant={displayType === 'Purchase' ? 'default' : displayType === 'Deposit' ? 'active' : 'processed'}>
                    {displayType}
                  </Badge>
                </TableCell>
                <TableCell className="text-[#A0AEC0] text-sm truncate max-w-[200px]">
                  {tx.reference_note || tx.reason || 'N/A'}
                </TableCell>
                <TableCell className={`text-right font-semibold ${displayType === 'Purchase' ? 'text-white' : 'text-[#38A169]'}`}>
                  {displayType === 'Purchase' ? `-${formatCurrency(tx.amount)}` : `+${formatCurrency(tx.amount)}`}
                </TableCell>
                <TableCell className="text-right text-[#A0AEC0] font-medium">-</TableCell>
              </TableRow>
            )})}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
