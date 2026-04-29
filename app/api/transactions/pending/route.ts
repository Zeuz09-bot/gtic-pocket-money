export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
import { NextRequest } from 'next/server';
import { ok, err, getAuthContext } from '@/lib/utils/api';
import { query } from '@/lib/db';

export async function GET(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) return err('Unauthorized', 'Authentication required', 401);
  if (auth.role !== 'admin')
    return err('Forbidden', 'Admin role required', 403);

  const { searchParams } = new URL(req.url);

  const status = searchParams.get('status') || 'PENDING';
  const search = searchParams.get('search') || '';
  const page = parseInt(searchParams.get('page') || '1', 10);
  const limit = parseInt(searchParams.get('limit') || '20', 10);
  const offset = (page - 1) * limit;

  try {
    let whereClause = `WHERE t.status = $1`;
    const countValues: any[] = [status];
    let paramIdx = 2;

    if (search) {
      whereClause += ` AND (t.reference_note ILIKE $${paramIdx} OR t.reason ILIKE $${paramIdx})`;
      countValues.push(`%${search}%`);
      paramIdx++;
    }

    // Count query
    const { rows: countRows } = await query(`
      SELECT COUNT(*) as exact_count
      FROM transactions t
      ${whereClause}
    `, countValues);
    const count = parseInt(countRows[0].exact_count, 10);

    // Data query
    const dataValues = [...countValues, limit, offset];
    const limitIdx = paramIdx++;
    const offsetIdx = paramIdx++;

    const { rows: data } = await query(`
      SELECT 
        t.id, t.wallet_id, t.type, t.amount, t.reference_note, t.reason,
        t.performed_by, t.created_at, t.status,
        t.approved_by, t.approved_at, t.rejected_by, t.rejected_at, t.reject_reason,
        w.student_id, w.is_frozen,
        s.first_name, s.last_name, s.class_id,
        c.name as class_name
      FROM transactions t
      JOIN wallets w ON t.wallet_id = w.id
      JOIN students s ON w.student_id = s.id
      JOIN classes c ON s.class_id = c.id
      ${whereClause}
      ORDER BY t.created_at DESC
      LIMIT $${limitIdx} OFFSET $${offsetIdx}
    `, dataValues);

    const formattedData = data.map((tx: any) => ({
      id: tx.id,
      wallet_id: tx.wallet_id,
      type: tx.type,
      amount: tx.amount,
      reference_note: tx.reference_note,
      reason: tx.reason,
      performed_by: tx.performed_by,
      created_at: tx.created_at,
      status: tx.status,
      approved_by: tx.approved_by,
      approved_at: tx.approved_at,
      rejected_by: tx.rejected_by,
      rejected_at: tx.rejected_at,
      reject_reason: tx.reject_reason,
      wallets: {
        id: tx.wallet_id,
        student_id: tx.student_id,
        is_frozen: tx.is_frozen,
        students: {
          id: tx.student_id,
          student_id: tx.student_id,
          first_name: tx.first_name,
          last_name: tx.last_name,
          class_id: tx.class_id,
          classes: {
            name: tx.class_name
          }
        }
      }
    }));

    return ok({
      transactions: formattedData,
      total: count,
      page,
      limit,
    });
  } catch (error) {
    return err('DatabaseError', (error as Error).message, 500);
  }
}
