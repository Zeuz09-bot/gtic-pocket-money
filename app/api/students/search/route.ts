export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
import { NextRequest } from 'next/server';
import { ok, err, getAuthContext } from '@/lib/utils/api';
import { query } from '@/lib/db';

export async function GET(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) return err('Unauthorized', 'Authentication required', 401);

  const { searchParams } = req.nextUrl;

  const className = searchParams.get('class');   // e.g. 'JSS1'
  const searchQ   = searchParams.get('q') ?? '';
  const includeAll = searchParams.get('include_all') === 'true';

  try {
    // ─── Resolve class_id from the class name ───────────────────
    let classId: number | null = null;
    if (className) {
      const { rows } = await query('SELECT id FROM classes WHERE name = $1', [className]);
      classId = rows[0]?.id ?? null;
    }

    // ─── Fetch matching active students and balances in ONE query ──
    const values: any[] = [];
    let sqlConditions = [];
    let paramIdx = 1;

    if (!includeAll && !searchQ.trim()) {
      sqlConditions.push(`s.status = 'active'`);
    }

    if (classId) {
      sqlConditions.push(`s.class_id = $${paramIdx++}`);
      values.push(classId);
    }

    if (searchQ.trim()) {
      sqlConditions.push(`(s.first_name ILIKE $${paramIdx} OR s.last_name ILIKE $${paramIdx} OR s.student_id ILIKE $${paramIdx})`);
      values.push(`%${searchQ}%`);
      paramIdx++;
    }

    const whereClause = sqlConditions.length > 0 ? `WHERE ${sqlConditions.join(' AND ')}` : '';

    const { rows: students } = await query(`
      SELECT 
        s.id, s.student_id, s.first_name, s.last_name, s.class_id,
        c.name as class_name,
        get_wallet_balance(w.id) as balance
      FROM students s
      LEFT JOIN classes c ON s.class_id = c.id
      LEFT JOIN wallets w ON s.id = w.student_id
      ${whereClause}
      ORDER BY s.first_name
      LIMIT 10
    `, values);

    if (students.length === 0) return ok([]);

    const results = students.map(s => ({
      id: s.id,
      student_id: s.student_id,
      first_name: s.first_name,
      last_name: s.last_name,
      class_name: s.class_name ?? '',
      balance: parseFloat(s.balance) || 0,
    }));

    return ok(results);
  } catch (error) {
    return err('DatabaseError', (error as Error).message, 500);
  }
}
