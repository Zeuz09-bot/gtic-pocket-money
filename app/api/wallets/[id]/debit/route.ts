export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
import { NextRequest } from 'next/server';
import { ok, err, getAuthContext, getIp, writeAuditLog, getActiveSessionId } from '@/lib/utils/api';
import { walletDebitSchema } from '@/lib/validations/schemas';
import { query } from '@/lib/db';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await getAuthContext(req);
  if (!auth) return err('Unauthorized', 'Authentication required', 401);
  if (auth.role !== 'staff' && auth.role !== 'admin') return err('Forbidden', 'Staff or admin role required', 403);

  const walletId = parseInt(params.id, 10);
  if (isNaN(walletId)) return err('BadRequest', 'Invalid wallet id', 400);

  const body = await req.json().catch(() => null);
  if (!body) return err('BadRequest', 'Invalid JSON body', 400);

  const parsed = walletDebitSchema.safeParse(body);
  if (!parsed.success) return err('ValidationError', parsed.error.message, 422);

  const { userId } = auth;
  const ip = getIp(req);
  const { amount, reference_note, reason } = parsed.data;

  try {
    // Verify wallet
    const { rows: walletRows } = await query('SELECT * FROM wallets WHERE id = $1', [walletId]);
    const wallet = walletRows[0];
    if (!wallet) return err('NotFound', 'Wallet not found', 404);
    if (wallet.is_frozen) return err('Forbidden', 'Wallet is frozen', 403);

    // Check balance
    const { rows: balanceRows } = await query('SELECT get_wallet_balance($1) as balance', [walletId]);
    const balance = parseFloat(balanceRows[0]?.balance) || 0;
    
    if (balance < amount) {
      return err('BadRequest', `Insufficient funds — balance: ₦${balance.toFixed(2)}, required: ₦${amount.toFixed(2)}`, 400);
    }

    const activeSessionId = await getActiveSessionId();

    // Insert transaction with PENDING status for approval
    const { rows: txnRows } = await query(
      `INSERT INTO transactions 
       (wallet_id, type, amount, reference_note, reason, performed_by, session_id, status) 
       VALUES ($1, 'debit', $2, $3, $4, $5, $6, 'PENDING') RETURNING *`,
      [walletId, amount, reference_note, reason, userId, activeSessionId]
    );
    const txn = txnRows[0];

    // NOTE: Ledger entry is NOT created here. It will be created
    // when a bursar approves the transaction via
    // POST /api/transactions/[id]/approve

    await writeAuditLog({
      user_id:      userId,
      action:       'WALLET_DEBIT',
      entity_table: 'wallets',
      entity_id:    walletId,
      new_value:    { amount, transaction_id: txn.id },
      ip_address:   ip,
    });

    return ok({ transaction: txn }, 201);
  } catch (error) {
    return err('DatabaseError', (error as Error).message, 500);
  }
}
