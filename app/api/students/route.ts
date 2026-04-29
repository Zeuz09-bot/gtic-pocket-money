export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
import { NextRequest } from 'next/server';
import { ok, err, getAuthContext, getIp, writeAuditLog } from '@/lib/utils/api';
import { createStudentSchema } from '@/lib/validations/schemas';
import { query, withTransaction } from '@/lib/db';

export async function GET(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) return err('Unauthorized', 'Authentication required', 401);

  const { searchParams } = req.nextUrl;

  const classParam  = searchParams.get('class');
  const status      = searchParams.get('status');
  const search      = searchParams.get('search');
  const includeAll  = searchParams.get('include_all') === 'true';

  const page = parseInt(searchParams.get('page') ?? '1', 10);
  const limit = Math.min(parseInt(searchParams.get('limit') ?? '100', 10), 500);
  const offset = (page - 1) * limit;

  try {
    let sqlConditions = [];
    const values: any[] = [];
    let paramIdx = 1;

    if (!includeAll && !status && !search) {
      sqlConditions.push(`s.status NOT IN ('graduated', 'archived')`);
    }

    if (classParam) {
      sqlConditions.push(`s.class_id = $${paramIdx++}`);
      values.push(classParam);
    }
    if (status) {
      sqlConditions.push(`s.status = $${paramIdx++}`);
      values.push(status);
    }
    if (search) {
      sqlConditions.push(`(s.first_name ILIKE $${paramIdx} OR s.last_name ILIKE $${paramIdx} OR s.student_id ILIKE $${paramIdx})`);
      values.push(`%${search}%`);
      paramIdx++;
    }

    const whereClause = sqlConditions.length > 0 ? `WHERE ${sqlConditions.join(' AND ')}` : '';

    // Count query
    const { rows: countRows } = await query(`SELECT COUNT(*) as exact_count FROM students s ${whereClause}`, values);
    const count = parseInt(countRows[0].exact_count, 10);

    // Data query
    const dataValues = [...values, limit, offset];
    const { rows: data } = await query(`
      SELECT 
        s.*, 
        c.name as class_name, 
        a.name as session_name, 
        w.id as wallet_id
      FROM students s
      LEFT JOIN classes c ON s.class_id = c.id
      LEFT JOIN academic_sessions a ON s.session_id = a.id
      LEFT JOIN wallets w ON s.id = w.student_id
      ${whereClause}
      ORDER BY s.last_name ASC
      LIMIT $${paramIdx++} OFFSET $${paramIdx++}
    `, dataValues);

    const formattedData = data.map((st: any) => ({
      ...st,
      classes: { name: st.class_name },
      academic_sessions: { name: st.session_name },
      wallets: st.wallet_id ? { id: st.wallet_id } : null,
    }));

    return ok({ data: formattedData, total: count, page, limit });
  } catch (error) {
    return err('DatabaseError', (error as Error).message, 500);
  }
}

export async function POST(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) return err('Unauthorized', 'Authentication required', 401);
  if (auth.role !== 'admin' && auth.role !== 'staff') return err('Forbidden', 'Admin or staff role required', 403);

  const body = await req.json().catch(() => null);
  if (!body) return err('BadRequest', 'Invalid JSON body', 400);

  const parsed = createStudentSchema.safeParse(body);
  if (!parsed.success) return err('ValidationError', parsed.error.message, 422);

  const { userId } = auth;
  const ip = getIp(req);
  const input = parsed.data;

  try {
    const { student, wallet } = await withTransaction(async (client) => {
      // Insert student
      const { rows: studentRows } = await client.query(
        `INSERT INTO students (student_id, first_name, last_name, class_id, session_id, status, notes) 
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
        [input.student_id, input.first_name, input.last_name, input.class_id, input.session_id, input.status || 'active', input.notes || null]
      );
      const newStudent = studentRows[0];

      // Provision wallet atomically
      const { rows: walletRows } = await client.query(
        `INSERT INTO wallets (student_id) VALUES ($1) RETURNING *`,
        [newStudent.id]
      );
      const newWallet = walletRows[0];

      return { student: newStudent, wallet: newWallet };
    });

    await writeAuditLog({
      user_id:      userId,
      action:       'STUDENT_CREATE',
      entity_table: 'students',
      entity_id:    student.id,
      new_value:    { student, wallet },
      ip_address:   ip,
    });

    return ok({ student, wallet }, 201);
  } catch (error) {
    const e = error as any;
    if (e.code === '23505') return err('Conflict', 'Student ID already exists', 409);
    return err('DatabaseError', e.message, 500);
  }
}
