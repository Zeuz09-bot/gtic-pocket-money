'use client';

import * as React from 'react';
import { Users, Receipt, Wallet, Loader2 } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

interface DashboardStats {
  totalStudents: number;
  lowStockItems: { id: number; name: string; stock_quantity: number }[];
  totalItems: number;
  todaysDeposits: number;
  todaysPurchases: number;
  totalVolume: number;
  totalTransactionsToday: number;
  depositCount: number;
  purchaseCount: number;
}

export default function DashboardPage() {
  const [stats, setStats] = React.useState<DashboardStats>({
    totalStudents: 0,
    lowStockItems: [],
    totalItems: 0,
    todaysDeposits: 0,
    todaysPurchases: 0,
    totalVolume: 0,
    totalTransactionsToday: 0,
    depositCount: 0,
    purchaseCount: 0,
  });
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    const fetchDashboard = async () => {
      setLoading(true);
      try {
        // Fetch students count
        const studentsRes = await fetch('/api/students?status=active&limit=500', { cache: 'no-store' });
        const studentsJson = await studentsRes.json();
        const studentCount = studentsJson.data?.data?.length ?? studentsJson.data?.length ?? 0;

        // Fetch items for low stock
        const itemsRes = await fetch('/api/items?status=active', { cache: 'no-store' });
        const itemsJson = await itemsRes.json();
        const items = itemsJson.data ?? [];
        const lowStock = items.filter((i: any) => i.stock_quantity < 10);

        // Fetch summary stats
        const summaryRes = await fetch('/api/reports/summary', { cache: 'no-store' });
        const summaryJson = await summaryRes.json();
        const summary = summaryJson.data ?? {};

        setStats({
          totalStudents: studentCount,
          lowStockItems: lowStock,
          totalItems: items.length,
          todaysDeposits: summary.todays_deposits ?? 0,
          todaysPurchases: summary.todays_purchases ?? 0,
          totalVolume: summary.total_volume_today ?? 0,
          totalTransactionsToday: summary.transaction_count_today ?? 0,
          depositCount: summary.deposit_count_today ?? 0,
          purchaseCount: summary.purchase_count_today ?? 0,
        });
      } catch {
        // error
      } finally {
        setLoading(false);
      }
    };

    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="w-8 h-8 text-[#C0392B] animate-spin" />
        <span className="ml-3 text-[#A0AEC0] text-lg">Loading dashboard...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      {/* Welcome Area */}
      <div>
        <h1 className="text-2xl font-bold text-white mb-1">Good Morning, Staff</h1>
        <p className="text-[#A0AEC0] text-sm">Here&apos;s what&apos;s happening in the school today.</p>
      </div>

      {/* 4 Stat Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1 - Total Students */}
        <div className="bg-[#151A23] border border-[#2D3748] rounded-xl p-5 shadow-sm">
          <div className="flex justify-between items-start mb-4">
            <h3 className="text-sm font-medium text-[#A0AEC0]">Total Students</h3>
            <div className="p-2 bg-[#1F2937] text-blue-400 rounded-lg">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold text-white">{stats.totalStudents.toLocaleString()}</span>
          </div>
          <div className="mt-2 text-xs font-medium text-[#A0AEC0]">
            Active students enrolled
          </div>
        </div>

        {/* Card 2 - Total Products */}
        <div className="bg-[#151A23] border border-[#2D3748] rounded-xl p-5 shadow-sm">
          <div className="flex justify-between items-start mb-4">
            <h3 className="text-sm font-medium text-[#A0AEC0]">Total Products</h3>
            <div className="p-2 bg-[#1F2937] text-red-400 rounded-lg">
              <Receipt className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold text-white">{stats.totalItems}</span>
          </div>
          <div className="mt-2 text-xs font-medium text-[#A0AEC0]">
            Active products in inventory
          </div>
        </div>

        {/* Card 3 - Todays Deposits */}
        <div className="bg-[#151A23] border border-[#2D3748] rounded-xl p-5 shadow-sm">
          <div className="flex justify-between items-start mb-4">
            <h3 className="text-sm font-medium text-[#A0AEC0]">Todays Deposit</h3>
            <div className="p-2 bg-[#1F2937] text-green-400 rounded-lg">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold text-white">{formatCurrency(stats.todaysDeposits)}</span>
          </div>
          <div className="mt-2 text-xs font-medium text-[#A0AEC0]">
            {stats.depositCount} deposit{stats.depositCount !== 1 ? 's' : ''} today
          </div>
        </div>

        {/* Card 4 - Todays Purchases */}
        <div className="bg-[#151A23] border border-[#2D3748] rounded-xl p-5 shadow-sm">
          <div className="flex justify-between items-start mb-4">
            <h3 className="text-sm font-medium text-[#A0AEC0]">Todays PURCHASES</h3>
            <div className="p-2 bg-[#1F2937] text-red-400 rounded-lg">
              <Receipt className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold text-white">{formatCurrency(stats.todaysPurchases)}</span>
          </div>
          <div className="mt-2 text-xs font-medium text-[#A0AEC0]">
            {stats.purchaseCount} purchase{stats.purchaseCount !== 1 ? 's' : ''} today
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Col: Chart Mockup - we'll keep this visual but note it needs transaction data */}
        <div className="lg:col-span-2 bg-[#151A23] border border-[#2D3748] rounded-xl p-6 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-sm font-semibold text-white">Weekly Revenue Overview</h2>
            <div className="flex gap-4 text-xs font-medium text-[#A0AEC0]">
              <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#C0392B]"></span>Purchases</div>
              <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#3182CE]"></span>Deposits</div>
            </div>
          </div>
          
          {/* Simple CSS Chart Representation */}
          <div className="flex-1 flex items-end justify-between px-4 pb-2 pt-10">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map((day, i) => (
              <div key={day} className="flex flex-col items-center gap-4 w-full">
                <div className="flex items-end gap-1.5 h-32 w-full justify-center">
                  <div className="w-3 bg-[#C0392B] rounded-t-sm" style={{ height: `${40 + (i * 15)}%` }}></div>
                  <div className="w-3 bg-[#3182CE] rounded-t-sm" style={{ height: `${30 + (i * 5) - (i%2 !== 0 ? 10 : 0)}%` }}></div>
                </div>
                <span className="text-xs text-[#A0AEC0] font-medium">{day}</span>
              </div>
            ))}
          </div>
          <p className="text-xs text-[#555555] mt-4 text-center">Chart data will populate once transactions are processed.</p>
        </div>

        {/* Right Col: Low Stock List */}
        <div className="bg-[#151A23] border border-[#2D3748] rounded-xl p-6 shadow-sm flex flex-col">
          <div className="flex flex-row items-center justify-between mb-6">
            <h2 className="text-sm font-semibold text-white">Low Stock Alerts</h2>
          </div>
          <div className="space-y-4 flex-1">
            {stats.lowStockItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center py-8">
                <p className="text-[#A0AEC0] font-medium mb-1">All stocked up! 🎉</p>
                <p className="text-xs text-[#555555]">No products are running low.</p>
              </div>
            ) : (
              stats.lowStockItems.slice(0, 5).map(item => (
                <div key={item.id} className="flex items-center justify-between p-3 rounded-lg bg-[#0E1217] border border-[#2D3748] hover:border-[#4A5568] transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-[#1F2937] flex items-center justify-center text-sm">
                      📦
                    </div>
                    <div>
                      <h4 className="text-sm font-medium text-white">{item.name}</h4>
                      <p className="text-xs text-[#A0AEC0]">{item.stock_quantity} remaining</p>
                    </div>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-1 rounded tracking-wider ${
                    item.stock_quantity === 0 
                      ? 'bg-red-500/10 text-red-500' 
                      : 'bg-yellow-500/10 text-yellow-500'
                  }`}>
                    {item.stock_quantity === 0 ? 'OUT' : 'LOW'}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
