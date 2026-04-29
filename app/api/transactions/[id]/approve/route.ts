export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
import { NextRequest } from 'next/server';
import { ok, err, getAuthContext, getIp, writeAuditLog } from '@/lib/utils/api';
import { query, withTransaction } from '@/lib/db';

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

  const { userId } = auth;
  const ip = getIp(req);

  try {
    // Perform approval logic directly in the API route to bypass DB function dependencies
    // (since the live DB might be missing the cached wallets.balance column)
    await withTransaction(async (client) => {
      // 1. Lock and fetch transaction row
      const { rows: txnRows } = await client.query(
        'SELECT * FROM transactions WHERE id = $1 FOR UPDATE',
        [txnId]
      );
      
      const txn = txnRows[0];
      if (!txn) throw new Error('Transaction not found');
      if (txn.status !== 'PENDING') throw new Error(`Transaction is already ${txn.status}`);
      
      // Only 'credit' (deposit) and 'debit' (adjustment/refund) go through this approval flow
      if (txn.type !== 'credit' && txn.type !== 'debit') {
        throw new Error(`Transaction type "${txn.type}" cannot be approved via this route`);
      }

      const entryType = txn.type; // 'credit' -> 'credit', 'debit' -> 'debit'

      // 2. Update transaction status
      await client.query(
        `UPDATE transactions 
         SET status = 'APPROVED', approved_by = $1, approved_at = NOW() 
         WHERE id = $2`,
        [userId, txnId]
      );

      // 3. Insert ledger entry (source of truth for balance)
      await client.query(
        `INSERT INTO ledger_entries (wallet_id, entry_type, amount, transaction_id) 
         VALUES ($1, $2, $3, $4)`,
        [txn.wallet_id, entryType, txn.amount, txnId]
      );

      // Note: We skip wallets.balance update because the column might not exist.
      // Live balance is always computed via get_wallet_balance() in the API.
    });

    // Audit log
    await writeAuditLog({
      user_id:        userId,
      action:         'TRANSACTION_APPROVED',
      entity_table:   'transactions',
      entity_id:      txnId,
      previous_value: { status: 'PENDING' },
      new_value:      { status: 'APPROVED', approved_by: userId },
      ip_address:     ip,
    });

    return ok({ message: 'Transaction approved', transaction_id: txnId });
  } catch (error) {
    return err('Conflict', (error as Error).message, 409);
  }
}
