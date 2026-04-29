export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
import { NextRequest } from 'next/server';
import { ok, err, getAuthContext, getIp, writeAuditLog } from '@/lib/utils/api';
import { createSessionSchema } from '@/lib/validations/schemas';
import { query, withTransaction } from '@/lib/db';

export async function GET(_req: NextRequest) {
  const auth = await getAuthContext(_req);
  if (!auth) return err('Unauthorized', 'Authentication required', 401);

  try {
    const { rows: data } = await query('SELECT * FROM academic_sessions ORDER BY created_at DESC');
    return ok(data);
  } catch (error) {
    return err('DatabaseError', (error as Error).message, 500);
  }
}

export async function POST(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) return err('Unauthorized', 'Authentication required', 401);
  if (auth.role !== 'staff' && auth.role !== 'admin') return err('Forbidden', 'Staff or admin role required', 403);

  const body = await req.json().catch(() => null);
  if (!body) return err('BadRequest', 'Invalid JSON body', 400);

  const parsed = createSessionSchema.safeParse(body);
  if (!parsed.success) return err('ValidationError', parsed.error.message, 422);

  const { userId } = auth;
  const ip = getIp(req);

  try {
    const session = await withTransaction(async (client) => {
      if (parsed.data.is_active) {
        await client.query('UPDATE academic_sessions SET is_active = false WHERE is_active = true');
      }

      const { rows } = await client.query(
        'INSERT INTO academic_sessions (name, is_active) VALUES ($1, $2) RETURNING *',
        [parsed.data.name, parsed.data.is_active ?? false]
      );
      return rows[0];
    });

    await writeAuditLog({
      user_id:      userId,
      action:       'SESSION_CREATE',
      entity_table: 'academic_sessions',
      entity_id:    session.id,
      new_value:    session,
      ip_address:   ip,
    });

    return ok(session, 201);
  } catch (error) {
    const e = error as any;
    if (e.code === '23505') return err('Conflict', 'Session with this name already exists', 409);
    return err('DatabaseError', e.message, 500);
  }
}
