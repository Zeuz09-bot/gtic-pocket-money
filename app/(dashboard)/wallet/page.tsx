'use client';

import * as React from 'react';
import { Wallet, ArrowUpRight, ArrowDownRight, Users, Download, Search, Filter, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/Table';
import { formatCurrency } from '@/lib/utils';
import { useRouter } from 'next/navigation';

interface StudentWithBalance {
  id: number;
  student_id: string;
  first_name: string;
  last_name: string;
  class_name: string;
  balance: number;
}

export default function WalletPage() {
  const router = useRouter();
  const [students, setStudents] = React.useState<StudentWithBalance[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [searchQuery, setSearchQuery] = React.useState('');

  const fetchStudentBalances = React.useCallback(async () => {
    setLoading(true);
    try {
      // Use the main students endpoint to get all students with high limit
      const res = await fetch('/api/students?limit=500');
      const json = await res.json();
      
      // Handle new paginated response format: { data: [...], total, page, limit }
      // or old format: { data: [...] }
      let studentData: any[] = [];
      if (json.data?.data && Array.isArray(json.data.data)) {
        studentData = json.data.data;
      } else if (Array.isArray(json.data)) {
        studentData = json.data;
      } else {
        studentData = [];
      }
      
      // Fetch wallet balances for each student
      const studentsWithBalances = await Promise.all(
        studentData.map(async (student: any) => {
          // Handle wallets as either array or single object
          const walletId = Array.isArray(student.wallets) 
            ? student.wallets[0]?.id 
            : student.wallets?.id;
          let balance = 0;
          if (walletId) {
            try {
              const balanceRes = await fetch(`/api/wallets/${walletId}/balance`);
              const balanceJson = await balanceRes.json();
              balance = balanceJson.data?.balance ?? balanceJson.balance ?? 0;
            } catch {
              balance = 0;
            }
          }
          return {
            id: student.id,
            student_id: student.student_id,
            first_name: student.first_name,
            last_name: student.last_name,
            class_name: student.classes?.name || '',
            balance,
          };
        })
      );
      setStudents(studentsWithBalances);
    } catch {
      // error
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchStudentBalances();
  }, [fetchStudentBalances]);

  // Computed stats
  const totalBalance = students.reduce((sum, s) => sum + s.balance, 0);
  const studentsWithBalance = students.filter(s => s.balance > 0).length;

  // Filter students based on search query
  const filteredStudents = React.useMemo(() => {
    if (!searchQuery.trim()) return students;
    const query = searchQuery.toLowerCase();
    return students.filter(s =>
      s.first_name.toLowerCase().includes(query) ||
      s.last_name.toLowerCase().includes(query) ||
      s.student_id.toLowerCase().includes(query)
    );
  }, [students, searchQuery]);

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">Wallet Management</h1>
          <p className="text-[#A0AEC0] text-sm">Manage student wallet balances, deposits, and withdrawals.</p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" className="hidden sm:inline-flex items-center gap-2">
            <Download className="w-4 h-4" /> Export
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-[#151A23] border border-[#2D3748] rounded-xl p-5 shadow-sm">
          <div className="flex justify-between items-start mb-4">
            <h3 className="text-sm font-medium text-[#A0AEC0]">Total Outstanding Balance</h3>
            <div className="p-2 bg-[#1F2937] text-blue-400 rounded-lg">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-bold text-white">{formatCurrency(totalBalance)}</div>
          <div className="mt-2 text-xs font-medium text-[#A0AEC0] flex items-center gap-1">
            <Users className="w-3 h-3" /> Across {studentsWithBalance} students
          </div>
        </div>

        <div className="bg-[#151A23] border border-[#2D3748] rounded-xl p-5 shadow-sm">
          <div className="flex justify-between items-start mb-4">
            <h3 className="text-sm font-medium text-[#A0AEC0]">Students with Balance</h3>
            <div className="p-2 bg-[#1F2937] text-green-400 rounded-lg">
              <ArrowUpRight className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-bold text-white">{studentsWithBalance}</div>
          <div className="mt-2 text-xs font-medium text-[#A0AEC0]">
            of {students.length} students shown
          </div>
        </div>

        <div className="bg-[#151A23] border border-[#2D3748] rounded-xl p-5 shadow-sm">
          <div className="flex justify-between items-start mb-4">
            <h3 className="text-sm font-medium text-[#A0AEC0]">Zero Balance Students</h3>
            <div className="p-2 bg-[#1F2937] text-red-400 rounded-lg">
              <ArrowDownRight className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-bold text-white">{students.filter(s => s.balance <= 0).length}</div>
          <div className="mt-2 text-xs font-medium text-[#A0AEC0]">
            May need top-up
          </div>
        </div>
      </div>

      {/* Student Balances Table */}
      <div className="bg-[#151A23] border border-[#2D3748] rounded-xl shadow-sm overflow-hidden flex flex-col">
        <div className="p-4 border-b border-[#2D3748] flex flex-col sm:flex-row gap-4 justify-between items-center">
          <h2 className="text-sm font-semibold text-white">Student Wallet Balances</h2>
          <div className="flex gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#A0AEC0]" />
              <input
                type="text"
                placeholder="Search student..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-[#0E1217] border border-[#2D3748] rounded-lg pl-10 pr-4 py-2 text-sm text-white placeholder:text-[#555555] focus:outline-none focus:border-[#C0392B] w-48"
              />
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-6 h-6 text-[#C0392B] animate-spin" />
            <span className="ml-3 text-[#A0AEC0]">Loading wallets...</span>
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <p className="text-[#A0AEC0] font-medium mb-1">No students found</p>
            <p className="text-xs text-[#555555]">{searchQuery ? 'Try a different search term.' : 'No students in the system.'}</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Student</TableHead>
                <TableHead>Class</TableHead>
                <TableHead>Student ID</TableHead>
                <TableHead className="text-right">Balance</TableHead>
                <TableHead className="text-right">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredStudents.map(student => (
                <TableRow 
                  key={student.id}
                  className="cursor-pointer group hover:bg-[#1A202C]/60 transition-colors"
                  onClick={() => router.push(`/students/${student.id}`)}
                >
                  <TableCell className="font-medium text-white">
                    <div className="flex items-center gap-3">
                      <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-orange-400 to-yellow-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                        {student.first_name?.[0]}{student.last_name?.[0]}
                      </div>
                      {student.first_name} {student.last_name}
                    </div>
                  </TableCell>
                  <TableCell className="text-[#A0AEC0]">{student.class_name}</TableCell>
                  <TableCell className="text-[#A0AEC0]">{student.student_id}</TableCell>
                  <TableCell className={`text-right font-semibold ${student.balance > 0 ? 'text-[#38A169]' : 'text-red-400'}`}>
                    {formatCurrency(student.balance)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Badge variant={student.balance > 0 ? 'active' : 'default'}>
                      {student.balance > 0 ? 'Funded' : 'Empty'}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
