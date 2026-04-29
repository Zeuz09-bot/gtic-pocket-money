export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
import { NextRequest } from 'next/server';
import { ok, err, getAuthContext, getActiveSessionId } from '@/lib/utils/api';
import { query } from '@/lib/db';

export async function GET(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) return err('Unauthorized', 'Authentication required', 401);

  // Use WAT (West Africa Time = UTC+1) so "today" aligns with the school's local day.
  const WAT_OFFSET_MS = 1 * 60 * 60 * 1000; // +1 hour

  const now = new Date();
  const watNow = new Date(now.getTime() + WAT_OFFSET_MS);
  
  // Build start/end of "today" in WAT, then convert back to UTC for the query
  const startOfTodayWAT = new Date(watNow);
  startOfTodayWAT.setUTCHours(0, 0, 0, 0);
  const startOfTodayUTC = new Date(startOfTodayWAT.getTime() - WAT_OFFSET_MS);

  const endOfTodayWAT = new Date(watNow);
  endOfTodayWAT.setUTCHours(23, 59, 59, 999);
  const endOfTodayUTC = new Date(endOfTodayWAT.getTime() - WAT_OFFSET_MS);

  try {
    const activeSessionId = await getActiveSessionId();
    if (!activeSessionId) return err('ServerError', 'No active academic session found', 500);

    const { rows: txns } = await query(`
      SELECT type, amount, reference_note 
      FROM transactions 
      WHERE created_at >= $1 
        AND created_at <= $2 
        AND session_id = $3
        AND status = 'APPROVED'
    `, [startOfTodayUTC.toISOString(), endOfTodayUTC.toISOString(), activeSessionId]);

    const summary = {
      todays_deposits: 0,
      todays_purchases: 0,
      todays_debits: 0,
      total_volume_today: 0,
      transaction_count_today: txns.length,
      deposit_count_today: 0,
      purchase_count_today: 0,
    };

    txns.forEach((t: any) => {
      const amt = Math.abs(parseFloat(t.amount));
      summary.total_volume_today += amt;
      
      if (t.type === 'credit') {
        summary.todays_deposits += amt;
        summary.deposit_count_today += 1;
      } else if (t.type === 'purchase') {
        summary.todays_purchases += amt;
        summary.purchase_count_today += 1;
      } else if (t.type === 'debit') {
        summary.todays_debits += amt;
      }
    });

    return ok(summary);
  } catch (error) {
    return err('DatabaseError', (error as Error).message, 500);
  }
}
