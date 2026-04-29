export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
import { NextRequest } from 'next/server';
import { ok, err, getAuthContext } from '@/lib/utils/api';
import { query } from '@/lib/db';

export async function GET(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) return err('Unauthorized', 'Authentication required', 401);
  if (auth.role !== 'admin') return err('Forbidden', 'Admin role required', 403);

  const { searchParams } = req.nextUrl;

  const action      = searchParams.get('action');
  const entity      = searchParams.get('entity_table');
  const userId      = searchParams.get('user_id');
  const from        = searchParams.get('from');
  const to          = searchParams.get('to');
  const page        = parseInt(searchParams.get('page') ?? '1', 10);
  const limit       = Math.min(parseInt(searchParams.get('limit') ?? '50', 10), 200);
  const offset      = (page - 1) * limit;

  try {
    let sqlConditions = [];
    const values: any[] = [];
    let paramIdx = 1;

    if (action) {
      sqlConditions.push(`action = $${paramIdx++}`);
      values.push(action);
    }
    if (entity) {
      sqlConditions.push(`entity_table = $${paramIdx++}`);
      values.push(entity);
    }
    if (userId) {
      sqlConditions.push(`user_id = $${paramIdx++}`);
      values.push(userId);
    }
    if (from) {
      sqlConditions.push(`created_at >= $${paramIdx++}`);
      values.push(from);
    }
    if (to) {
      sqlConditions.push(`created_at <= $${paramIdx++}`);
      values.push(to);
    }

    const whereClause = sqlConditions.length > 0 ? `WHERE ${sqlConditions.join(' AND ')}` : '';

    // Count query
    const { rows: countRows } = await query(`SELECT COUNT(*) as exact_count FROM audit_logs ${whereClause}`, values);
    const count = parseInt(countRows[0].exact_count, 10);

    // Data query
    const dataValues = [...values, limit, offset];
    const { rows: data } = await query(
      `SELECT * FROM audit_logs ${whereClause} ORDER BY created_at DESC LIMIT $${paramIdx++} OFFSET $${paramIdx++}`,
      dataValues
    );

    return ok({ logs: data, total: count, page, limit });
  } catch (error) {
    return err('DatabaseError', (error as Error).message, 500);
  }
}
