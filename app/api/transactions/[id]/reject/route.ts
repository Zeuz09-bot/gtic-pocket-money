export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
import { NextRequest } from 'next/server';
import { ok, err, getAuthContext, getIp, writeAuditLog } from '@/lib/utils/api';
import { query } from '@/lib/db';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await getAuthContext(req);
  if (!auth) return err('Unauthorized', 'Authentication required', 401);
  if (auth.role !== 'admin')
    return err('Forbidden', 'Admin role required', 403);

  const txnId = parseInt(params.id, 10);
  if (isNaN(txnId)) return err('BadRequest', 'Invalid transaction id', 400);

  const body = await req.json().catch(() => ({}));
  const rejectReason = (body as any)?.reason || '';

  const { userId } = auth;
  const ip = getIp(req);

  try {
    // 1. Fetch the pending transaction
    const { rows } = await query('SELECT * FROM transactions WHERE id = $1', [txnId]);
    const txn = rows[0];

    if (!txn) return err('NotFound', 'Transaction not found', 404);
    if (txn.status !== 'PENDING')
      return err('Conflict', `Transaction is already ${txn.status}`, 409);

    // 2. Update status to REJECTED — NO ledger entry created
    await query(
      `UPDATE transactions 
       SET status = 'REJECTED', rejected_by = $1, rejected_at = NOW(), reject_reason = $2 
       WHERE id = $3`,
      [userId, rejectReason, txnId]
    );

    // 3. Audit log
    await writeAuditLog({
      user_id:        userId,
      action:         'TRANSACTION_REJECTED',
      entity_table:   'transactions',
      entity_id:      txnId,
      previous_value: { status: 'PENDING' },
      new_value:      { status: 'REJECTED', rejected_by: userId, reason: rejectReason },
      ip_address:     ip,
    });

    return ok({ message: 'Transaction rejected', transaction_id: txnId });
  } catch (error) {
    return err('DatabaseError', (error as Error).message, 500);
  }
}
