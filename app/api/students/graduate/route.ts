export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
import { NextRequest } from 'next/server';
import { ok, err, getAuthContext, getIp, writeAuditLog } from '@/lib/utils/api';
import { query, withTransaction } from '@/lib/db';

export async function POST(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) return err('Unauthorized', 'Authentication required', 401);
  if (auth.role !== 'admin') return err('Forbidden', 'Admin role required', 403);

  const body = await req.json().catch(() => null);
  if (!body?.student_id) return err('BadRequest', 'student_id is required', 400);

  const { userId } = auth;
  const ip = getIp(req);

  try {
    const studentId = parseInt(body.student_id, 10);
    if (isNaN(studentId)) return err('BadRequest', 'Invalid student_id', 400);

    // Fetch student and verify SS3 status
    const { rows } = await query(`
      SELECT s.id, s.status, c.name as class_name 
      FROM students s 
      JOIN classes c ON s.class_id = c.id 
      WHERE s.id = $1 AND s.status = 'active'
    `, [studentId]);
    const student = rows[0];

    if (!student) return err('NotFound', 'Active student not found', 404);
    if (student.class_name !== 'SS3') {
      return err('BadRequest', 'Only SS3 students can be graduated', 400);
    }

    await withTransaction(async (client) => {
      // Mark student as graduated
      await client.query(`UPDATE students SET status = 'graduated' WHERE id = $1`, [studentId]);
      
      // Freeze wallet
      await client.query(`UPDATE wallets SET is_frozen = true WHERE student_id = $1`, [studentId]);
    });

    await writeAuditLog({
      user_id:        userId,
      action:         'STUDENT_GRADUATE',
      entity_table:   'students',
      entity_id:      studentId,
      previous_value: { status: 'active' },
      new_value:      { status: 'graduated', wallet_frozen: true },
      ip_address:     ip,
    });

    return ok({ graduated: true, student_id: studentId });
  } catch (error) {
    return err('DatabaseError', (error as Error).message, 500);
  }
}
