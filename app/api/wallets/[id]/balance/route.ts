export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
import { NextRequest } from 'next/server';
import { ok, err, getAuthContext } from '@/lib/utils/api';
import { query } from '@/lib/db';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await getAuthContext(req);
  if (!auth) return err('Unauthorized', 'Authentication required', 401);
  if (auth.role !== 'staff' && auth.role !== 'admin') return err('Forbidden', 'Staff or admin role required', 403);

  const walletId = parseInt(params.id, 10);
  if (isNaN(walletId)) return err('BadRequest', 'Invalid wallet id', 400);

  try {
    const { rows } = await query('SELECT get_wallet_balance($1) as balance', [walletId]);
    return ok({ wallet_id: walletId, balance: parseFloat(rows[0]?.balance) || 0 });
  } catch (error) {
    return err('DatabaseError', (error as Error).message, 500);
  }
}
