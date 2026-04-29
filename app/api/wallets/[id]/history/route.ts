export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
import { NextRequest } from 'next/server';
import { ok, err, getAuthContext, getActiveSessionId } from '@/lib/utils/api';
import { query } from '@/lib/db';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await getAuthContext(req);
  if (!auth) return err('Unauthorized', 'Authentication required', 401);

  const walletId = parseInt(params.id, 10);
  if (isNaN(walletId)) return err('BadRequest', 'Invalid wallet id', 400);

  const { searchParams } = req.nextUrl;

  const type    = searchParams.get('type');
  const from    = searchParams.get('from');
  const to      = searchParams.get('to');
  const min     = searchParams.get('min');
  const max     = searchParams.get('max');
  const page    = parseInt(searchParams.get('page') ?? '1', 10);
  const limit   = Math.min(parseInt(searchParams.get('limit') ?? '20', 10), 100);
  const offset  = (page - 1) * limit;

  try {
    const activeSessionId = await getActiveSessionId();
    
    // Build dynamic SQL query
    let sql = 'FROM transactions WHERE wallet_id = $1 AND session_id = $2';
    const values: any[] = [walletId, activeSessionId];
    let paramIdx = 3;

    if (type) {
      sql += ` AND type = $${paramIdx++}`;
      values.push(type);
    }
    if (from) {
      sql += ` AND created_at >= $${paramIdx++}`;
      values.push(from);
    }
    if (to) {
      sql += ` AND created_at <= $${paramIdx++}`;
      values.push(to);
    }
    if (min) {
      sql += ` AND amount >= $${paramIdx++}`;
      values.push(parseFloat(min));
    }
    if (max) {
      sql += ` AND amount <= $${paramIdx++}`;
      values.push(parseFloat(max));
    }

    // Count query
    const { rows: countRows } = await query(`SELECT COUNT(*) as exact_count ${sql}`, values);
    const count = parseInt(countRows[0].exact_count, 10);

    // Data query
    sql += ` ORDER BY created_at DESC LIMIT $${paramIdx++} OFFSET $${paramIdx++}`;
    values.push(limit, offset);

    const { rows: data } = await query(`SELECT * ${sql}`, values);

    return ok({ transactions: data, total: count, page, limit });
  } catch (error) {
    return err('DatabaseError', (error as Error).message, 500);
  }
}
