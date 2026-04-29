export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
import { NextRequest } from 'next/server';
import { ok, err, getAuthContext, getIp, writeAuditLog } from '@/lib/utils/api';
import { updateStudentSchema } from '@/lib/validations/schemas';
import { query, withTransaction } from '@/lib/db';

/* ─── Shared Fetcher ─────────────────────────────────────────────────── */
async function getStudentByIdentifier(identifier: string) {
  const isNumeric = /^\d+$/.test(identifier);
  
  let sql = `
    SELECT 
      s.*, 
      c.name as class_name, 
      a.name as session_name, 
      w.id as wallet_id
    FROM students s
    LEFT JOIN classes c ON s.class_id = c.id
    LEFT JOIN academic_sessions a ON s.session_id = a.id
    LEFT JOIN wallets w ON s.id = w.student_id
  `;
  
  const values: any[] = [];
  
  if (isNumeric) {
    sql += ' WHERE s.id = $1';
    values.push(parseInt(identifier, 10));
  } else {
    sql += ' WHERE s.student_id = $1';
    values.push(identifier);
  }

  const { rows } = await query(sql, values);
  if (rows.length === 0) return null;

  const st = rows[0] as any;
  return {
    ...st,
    classes: { name: st.class_name },
    academic_sessions: { name: st.session_name },
    wallets: st.wallet_id ? { id: st.wallet_id } : null,
  } as any;
}

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await getAuthContext(req);
  if (!auth) return err('Unauthorized', 'Authentication required', 401);

  try {
    const data = await getStudentByIdentifier(params.id);
    if (!data) return err('NotFound', 'Student not found', 404);
    
    // Fetch balance
    let balance = 0;
    if (data.wallets && data.wallets.id) {
      const { rows } = await query('SELECT get_wallet_balance($1) as balance', [data.wallets.id]);
      balance = parseFloat(rows[0]?.balance) || 0;
      data.wallets.balance = balance;
    }

    // Add convenience name field as requested by user
    const student = {
      ...data,
      name: `${data.first_name} ${data.last_name}`,
    };

    return ok(student);
  } catch (error) {
    return err('DatabaseError', (error as Error).message, 500);
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await getAuthContext(req);
  if (!auth) return err('Unauthorized', 'Authentication required', 401);
  if (auth.role !== 'admin' && auth.role !== 'staff') return err('Forbidden', 'Admin or staff role required', 403);

  const body = await req.json().catch(() => null);
  if (!body) return err('BadRequest', 'Invalid JSON body', 400);

  const parsed = updateStudentSchema.safeParse(body);
  if (!parsed.success) return err('ValidationError', parsed.error.message, 422);

  const { userId } = auth;
  const ip = getIp(req);

  try {
    // Fetch record to get the internal ID
    const before = await getStudentByIdentifier(params.id);
    if (!before) return err('NotFound', 'Student not found', 404);

    const updateFields = [];
    const values = [];
    let idx = 1;

    for (const [key, value] of Object.entries(parsed.data)) {
      if (value !== undefined) {
        updateFields.push(`${key} = $${idx++}`);
        values.push(value);
      }
    }

    if (updateFields.length === 0) {
      return ok(before);
    }

    values.push(before.id);
    const { rows } = await query(
      `UPDATE students SET ${updateFields.join(', ')} WHERE id = $${idx} RETURNING *`,
      values
    );
    const updated = rows[0];

    await writeAuditLog({
      user_id:        userId,
      action:         'STUDENT_UPDATE',
      entity_table:   'students',
      entity_id:      before.id,
      previous_value: before,
      new_value:      updated,
      ip_address:     ip,
    });

    return ok(updated);
  } catch (error) {
    return err('DatabaseError', (error as Error).message, 500);
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await getAuthContext(req);
  if (!auth) return err('Unauthorized', 'Authentication required', 401);
  if (auth.role !== 'admin') return err('Forbidden', 'Admin role required', 403);

  const { userId } = auth;
  const ip = getIp(req);

  try {
    const before = await getStudentByIdentifier(params.id);
    if (!before) return err('NotFound', 'Student not found', 404);

    await withTransaction(async (client) => {
      // Delete wallet first (wallets table has FK to students)
      if (before.wallets && before.wallets.id) {
        await client.query('DELETE FROM wallets WHERE id = $1', [before.wallets.id]);
      }
      // Now delete the student
      await client.query('DELETE FROM students WHERE id = $1', [before.id]);
    });

    await writeAuditLog({
      user_id:        userId,
      action:         'STUDENT_DELETE',
      entity_table:   'students',
      entity_id:      before.id,
      previous_value: before,
      new_value:      {},
      ip_address:     ip,
    });

    return ok({ success: true });
  } catch (error) {
    return err('DatabaseError', (error as Error).message, 500);
  }
}
