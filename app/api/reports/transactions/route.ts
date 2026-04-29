export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
import { NextRequest, NextResponse } from 'next/server';
import { ok, err, getAuthContext } from '@/lib/utils/api';
import { query } from '@/lib/db';

export async function GET(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) return err('Unauthorized', 'Authentication required', 401);

  const { searchParams } = req.nextUrl;

  const type         = searchParams.get('type');
  const status       = searchParams.get('status') || 'APPROVED'; // default: only approved transactions
  const from         = searchParams.get('from');
  const to           = searchParams.get('to');
  const studentId    = searchParams.get('student_id');
  const exportFormat = searchParams.get('export');
  const showAll      = searchParams.get('all_statuses') === 'true'; // opt-in to show all statuses

  try {
    const sqlConditions: string[] = [];
    const values: any[] = [];
    let paramIdx = 1;

    // Status filter — default APPROVED unless caller passes all_statuses=true
    if (!showAll) {
      sqlConditions.push(`t.status = $${paramIdx++}`);
      values.push(status);
    }

    if (type) {
      sqlConditions.push(`t.type = $${paramIdx++}`);
      values.push(type);
    }
    if (from) {
      sqlConditions.push(`t.created_at >= $${paramIdx++}`);
      values.push(from);
    }
    if (to) {
      sqlConditions.push(`t.created_at <= $${paramIdx++}`);
      values.push(to);
    }
    if (studentId) {
      sqlConditions.push(`s.student_id = $${paramIdx++}`);
      values.push(studentId);
    }

    const whereClause = sqlConditions.length > 0 ? `WHERE ${sqlConditions.join(' AND ')}` : '';

    const { rows: data } = await query(`
      SELECT
        t.id, t.type, t.amount, t.status,
        t.reference_note, t.reason, t.created_at, t.performed_by,
        t.approved_by, t.approved_at,
        t.rejected_by, t.rejected_at, t.reject_reason,
        s.student_id as s_student_id, s.first_name, s.last_name
      FROM transactions t
      JOIN wallets w ON t.wallet_id = w.id
      JOIN students s ON w.student_id = s.id
      ${whereClause}
      ORDER BY t.created_at DESC
      LIMIT 5000
    `, values);

    // Format data to match expected JSON structure
    const formattedData = data.map((t: any) => ({
      id:             t.id,
      type:           t.type,
      amount:         t.amount,
      status:         t.status,
      reference_note: t.reference_note,
      reason:         t.reason,
      created_at:     t.created_at,
      performed_by:   t.performed_by,
      approved_by:    t.approved_by,
      approved_at:    t.approved_at,
      rejected_by:    t.rejected_by,
      rejected_at:    t.rejected_at,
      reject_reason:  t.reject_reason,
      wallets: {
        student_id: t.s_student_id,
        students: {
          student_id: t.s_student_id,
          first_name: t.first_name,
          last_name:  t.last_name,
        }
      }
    }));

    if (exportFormat === 'csv') {
      const header = 'Transaction ID,Date,Student ID,Student Name,Type,Status,Reference Note,Reason,Amount\n';
      const rows = formattedData.map((t: any) => {
        const student  = t.wallets?.students;
        const name     = student ? `${student.first_name} ${student.last_name}` : '';
        const sid      = student?.student_id ?? '';
        const typeLabel = t.type === 'credit' ? 'Deposit'
                        : t.type === 'debit'   ? 'Debit/Refund'
                        : t.type === 'purchase' ? 'Purchase'
                        : t.type;
        return [
          t.id,
          new Date(t.created_at).toLocaleString(),
          sid,
          `"${name}"`,
          typeLabel,
          t.status,
          `"${(t.reference_note ?? '').replace(/"/g, '""')}"`,
          `"${(t.reason ?? '').replace(/"/g, '""')}"`,
          t.amount,
        ].join(',');
      }).join('\n');

      return new NextResponse(header + rows, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv',
          'Content-Disposition': `attachment; filename="transactions_export_${Date.now()}.csv"`,
        },
      });
    }

    return ok(formattedData);
  } catch (error) {
    return err('DatabaseError', (error as Error).message, 500);
  }
}
