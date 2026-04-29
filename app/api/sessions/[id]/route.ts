export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
import { NextRequest } from 'next/server';
import { ok, err, getAuthContext, getIp, writeAuditLog } from '@/lib/utils/api';
import { query, withTransaction } from '@/lib/db';

/**
 * DELETE /api/sessions/:id
 *
 * Deletes an academic session.
 *
 * Query params:
 *   ?cascade=true  — First nullifies all related transactions/orders/ledger entries
 *                    so FK constraints don't block deletion. USE WITH CAUTION.
 */
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await getAuthContext(req);
  if (!auth) return err('Unauthorized', 'Authentication required', 401);
  if (auth.role !== 'staff' && auth.role !== 'admin') return err('Forbidden', 'Staff or admin role required', 403);

  const sessionId = parseInt(params.id, 10);
  if (isNaN(sessionId)) return err('BadRequest', 'Invalid session id', 400);

  const { userId }  = auth;
  const ip          = getIp(req);
  // Always cascade by default unless explicitly told not to, as per user workflow preferences
  const cascade     = req.nextUrl.searchParams.get('cascade') !== 'false';

  try {
    // Guard: never delete the active session
    const { rows } = await query('SELECT id, is_active, name FROM academic_sessions WHERE id = $1', [sessionId]);
    const session = rows[0];

    if (!session) return err('NotFound', 'Session not found', 404);
    if (session.is_active) {
      return err('Conflict', 'Cannot delete the currently active session. Switch to another session first.', 409);
    }

    if (cascade) {
      // ── Cascade delete: use database function to bypass immutability trigger ──────────
      const { rows: resultRows } = await query('SELECT cascade_delete_session($1) AS result', [sessionId]);
      const parsedResult = resultRows[0]?.result;

      if (!parsedResult?.success) {
        return err('Conflict', parsedResult?.error || 'Cascade delete failed', 409);
      }

      // Session already deleted by cascade function, just log audit
      await writeAuditLog({
        user_id:      userId,
        action:       'DELETE_SESSION_CASCADE',
        entity_table: 'academic_sessions',
        entity_id:    sessionId,
        new_value:    { status: 'deleted', cascade: true, session_name: session.name },
        ip_address:   ip,
      });

      return ok({ deleted: true, cascade }, 200);
    } else {
       // Without cascade: direct delete. Will fail with constraint violation if referenced.
       await query('DELETE FROM academic_sessions WHERE id = $1', [sessionId]);
       
       await writeAuditLog({
        user_id:      userId,
        action:       'DELETE_SESSION',
        entity_table: 'academic_sessions',
        entity_id:    sessionId,
        new_value:    { status: 'deleted', cascade: false, session_name: session.name },
        ip_address:   ip,
      });

      return ok({ deleted: true, cascade }, 200);
    }
  } catch (error) {
    console.error('Session delete error:', error);
    return err('DatabaseError', `Delete failed: ${(error as Error).message}`, 500);
  }
}

/**
 * PATCH /api/sessions/:id
 * Sets this session as the active one (deactivates all others first).
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await getAuthContext(req);
  if (!auth) return err('Unauthorized', 'Authentication required', 401);
  if (auth.role !== 'staff' && auth.role !== 'admin') return err('Forbidden', 'Staff or admin role required', 403);

  const sessionId   = parseInt(params.id, 10);
  if (isNaN(sessionId)) return err('BadRequest', 'Invalid session id', 400);

  const { userId }  = auth;
  const ip          = getIp(req);

  try {
    const updatedSession = await withTransaction(async (client) => {
      // Deactivate all sessions
      await client.query('UPDATE academic_sessions SET is_active = false WHERE id != 0');
      
      // Activate selected session
      const { rows } = await client.query(
        'UPDATE academic_sessions SET is_active = true WHERE id = $1 RETURNING *',
        [sessionId]
      );
      return rows[0];
    });

    if (!updatedSession) {
      return err('NotFound', 'Session not found', 404);
    }

    await writeAuditLog({
      user_id:      userId,
      action:       'SET_ACTIVE_SESSION',
      entity_table: 'academic_sessions',
      entity_id:    sessionId,
      new_value:    { is_active: true },
      ip_address:   ip,
    });

    return ok({ session: updatedSession }, 200);
  } catch (error) {
    return err('DatabaseError', (error as Error).message, 500);
  }
}
