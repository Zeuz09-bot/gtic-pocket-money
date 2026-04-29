export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
import { NextRequest } from 'next/server';
import { ok, err, getAuthContext, getIp, writeAuditLog } from '@/lib/utils/api';
import { query, withTransaction } from '@/lib/db';

export async function POST(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) return err('Unauthorized', 'Authentication required', 401);

  // Role check: allow admin or staff
  const role = auth.role;
  if (role && role !== 'admin' && role !== 'staff') return err('Forbidden', 'Admin or staff role required', 403);

  const { userId } = auth;
  const ip = getIp(req);
  const body = await req.json().catch(() => ({}));
  const session_id: number | undefined = body.session_id;

  if (!session_id) return err('BadRequest', 'session_id is required', 400);

  try {
    // ── 1. Fetch all classes ordered by sort_order ──────────────────────────
    const { rows: classes } = await query('SELECT id, name, sort_order FROM classes ORDER BY sort_order');

    if (classes.length === 0) {
      return err('DatabaseError', 'No classes found', 500);
    }

    // Determine the maximum sort_order (i.e., the "final year" class — e.g. SS3)
    const maxSortOrder = Math.max(...classes.map((c: any) => parseInt(c.sort_order, 10)));

    // Build a map: current_sort_order → next class object
    const nextClassMap = new Map<number, { id: number; name: string }>();
    classes.forEach((c: any) => {
      const sortOrder = parseInt(c.sort_order, 10);
      const next = classes.find((n: any) => parseInt(n.sort_order, 10) === sortOrder + 1);
      if (next) nextClassMap.set(sortOrder, { id: parseInt(next.id, 10), name: next.name });
    });

    // ── 2. Fetch all active students with their class ────────────────────────
    const { rows: students } = await query(`
      SELECT s.id, s.class_id, c.name as class_name, c.sort_order 
      FROM students s
      JOIN classes c ON s.class_id = c.id
      WHERE s.status = 'active'
    `);

    if (students.length === 0) {
      return ok({ promoted_count: 0, skipped_ss3_count: 0, message: 'No active students found to promote.' });
    }

    const promoted: number[] = [];
    const graduated: number[] = [];

    // ── 3. Build promotion and graduation tasks ─────────────────────────────
    const promotionTasks: Array<{
      studentId: number;
      currentClassId: number;
      nextClass: { id: number; name: string };
    }> = [];
    const graduationTasks: Array<{
      studentId: number;
      currentClassId: number;
    }> = [];

    for (const student of students) {
      const sortOrder = parseInt(student.sort_order, 10);

      if (sortOrder >= maxSortOrder) {
        graduationTasks.push({
          studentId: parseInt(student.id, 10),
          currentClassId: parseInt(student.class_id, 10),
        });
        continue;
      }

      const nextClass = nextClassMap.get(sortOrder);
      if (!nextClass) continue;

      promotionTasks.push({
        studentId: parseInt(student.id, 10),
        currentClassId: parseInt(student.class_id, 10),
        nextClass,
      });
    }

    if (promotionTasks.length === 0 && graduationTasks.length === 0) {
      return ok({
        promoted_count: 0,
        graduated_count: 0,
        message: 'No eligible students to promote or graduate.',
      });
    }

    // ── 4 & 5. Execute all promotions and graduations atomically ───────────
    await withTransaction(async (client) => {
      for (const task of promotionTasks) {
        await client.query('UPDATE students SET class_id = $1 WHERE id = $2', [task.nextClass.id, task.studentId]);
        
        await client.query(
          `INSERT INTO student_class_history (student_id, previous_class_id, new_class_id, session_id, performed_by)
           VALUES ($1, $2, $3, $4, $5)`,
          [task.studentId, task.currentClassId, task.nextClass.id, session_id, userId]
        );
        promoted.push(task.studentId);
      }

      for (const task of graduationTasks) {
        await client.query(`UPDATE students SET status = 'graduated' WHERE id = $1`, [task.studentId]);
        // Freeze wallet upon graduation
        await client.query(`UPDATE wallets SET is_frozen = true WHERE student_id = $1`, [task.studentId]);
        // NOTE: We do not insert into student_class_history for graduates because new_class_id is NOT NULL in the schema.
        graduated.push(task.studentId);
      }
    });

    // ── 6. Audit log ─────────────────────────────────────────────────────────
    await writeAuditLog({
      user_id:      userId,
      action:       'BULK_PROMOTE',
      entity_table: 'students',
      entity_id:    0,
      new_value:    {
        promoted_count:     promoted.length,
        graduated_count:    graduated.length,
        session_id,
      },
      ip_address: ip,
    });

    return ok({
      promoted_count:    promoted.length,
      graduated_count:   graduated.length,
    });
  } catch (error) {
    return err('DatabaseError', (error as Error).message, 500);
  }
}
