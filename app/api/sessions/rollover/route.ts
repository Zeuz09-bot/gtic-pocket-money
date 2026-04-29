export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
import { NextRequest } from 'next/server';
import { ok, err, getAuthContext, getIp, writeAuditLog } from '@/lib/utils/api';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/db';

import { sessionNameSchema } from '@/lib/validations/schemas';

const rolloverSchema = z.object({
  new_session_name: sessionNameSchema,
});

export async function POST(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) return err('Unauthorized', 'Authentication required', 401);
  if (auth.role !== 'staff' && auth.role !== 'admin') return err('Forbidden', 'Staff or admin role required', 403);

  const body = await req.json().catch(() => null);
  if (!body) return err('BadRequest', 'Invalid JSON body', 400);

  const parsed = rolloverSchema.safeParse(body);
  if (!parsed.success) return err('ValidationError', parsed.error.message, 422);

  const { userId } = auth;
  const ip = getIp(req);
  const { new_session_name } = parsed.data;

  try {
    const { newSession, carriedCount } = await withTransaction(async (client) => {
      // 1. Fetch current active session ID
      const { rows: currentSessionRows } = await client.query(
        'SELECT id, name FROM academic_sessions WHERE is_active = true LIMIT 1'
      );
      const prevSessionName = currentSessionRows[0]?.name ?? 'Previous Session';

      // 2. Fetch all current balances for ALL active students right before we rollover
      const { rows: activeStudents } = await client.query(`
        SELECT s.id, s.student_id, w.id AS wallet_id
        FROM students s
        JOIN wallets w ON s.id = w.student_id
        WHERE s.status = 'active'
      `);

      const carriedBalances: { walletId: number; amount: number }[] = [];
      
      // Fetch balance using get_wallet_balance() for each active wallet
      if (activeStudents.length > 0) {
        const walletIds = activeStudents.map(s => parseInt(s.wallet_id, 10));
        const { rows: balances } = await client.query(
          'SELECT id, get_wallet_balance(id) as balance FROM wallets WHERE id = ANY($1::bigint[])',
          [walletIds]
        );
        
        for (const b of balances) {
          const balance = parseFloat(b.balance) || 0;
          if (balance > 0) {
            carriedBalances.push({ walletId: parseInt(b.id, 10), amount: balance });
          }
        }
      }

      // 3. Deactivate all existing sessions
      await client.query('UPDATE academic_sessions SET is_active = false WHERE is_active = true');

      // 4. Create NEW session (and keep it active)
      const { rows: newSessionRows } = await client.query(
        'INSERT INTO academic_sessions (name, is_active) VALUES ($1, true) RETURNING *',
        [new_session_name]
      );
      const newSessionRecord = newSessionRows[0];
      const newSessionId = newSessionRecord.id;

      // 5. Insert "Balance Brought Forward" transactions attached to NEW session_id
      if (carriedBalances.length > 0) {
        for (const cb of carriedBalances) {
          const reference_note = `Balance Brought Forward from ${prevSessionName}`;
          
          const { rows: txns } = await client.query(
            `INSERT INTO transactions 
             (wallet_id, type, amount, reference_note, reason, performed_by, session_id, status, approved_by, approved_at) 
             VALUES ($1, 'adjustment', $2, $3, 'Session Rollover', $4, $5, 'APPROVED', $4, NOW()) 
             RETURNING id`,
            [cb.walletId, cb.amount, reference_note, userId, newSessionId]
          );
          
          const txnId = txns[0].id;

          // Also insert ledger entries for these adjustments
          await client.query(
            `INSERT INTO ledger_entries (wallet_id, entry_type, amount, transaction_id) 
             VALUES ($1, 'credit', $2, $3)`,
            [cb.walletId, cb.amount, txnId]
          );

          // Reconcile cached balance (skipped as column might not exist)
          // await client.query('SELECT fix_balance($1)', [cb.walletId]);
        }
      }
      
      return { newSession: newSessionRecord, carriedCount: carriedBalances.length };
    });

    await writeAuditLog({
      user_id:      userId,
      action:       'SESSION_ROLLOVER',
      entity_table: 'academic_sessions',
      entity_id:    newSession.id,
      new_value:    { session_name: new_session_name, carried_accounts: carriedCount },
      ip_address:   ip,
    });

    return ok({ new_session: newSession, carry_forward_count: carriedCount }, 201);
  } catch (error) {
    const e = error as any;
    if (e.code === '23505') return err('Conflict', 'Session with this name already exists', 409);
    return err('DatabaseError', e.message, 500);
  }
}
