export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
import { NextRequest } from 'next/server';
import { ok, err, getAuthContext, getIp, writeAuditLog, getActiveSessionId } from '@/lib/utils/api';
import { processQueueSchema } from '@/lib/validations/schemas';
import { query, withTransaction } from '@/lib/db';

interface OrderResult {
  student_id: number;
  item_id?:   number;
  qty?:       number;
  status:     'success' | 'failed';
  order_id?:  number;
  reason?:    string;
}

/**
 * Phase 1: Pre-validate ALL items in the queue in a SINGLE batch query.
 * Returns a map of item_id → item data, or an error string.
 */
async function batchFetchItems(itemIds: number[]) {
  if (itemIds.length === 0) return new Map();
  const unique = Array.from(new Set(itemIds));
  try {
    const { rows } = await query(
      'SELECT id, name, stock_quantity, price, status FROM items WHERE id = ANY($1::int[])',
      [unique]
    );
    return new Map(rows.map((i) => [parseInt(i.id, 10), i]));
  } catch {
    return null;
  }
}

/**
 * Phase 2: Pre-validate ALL students in the queue in a SINGLE batch query.
 * Returns a map of student_id → { status, wallet: { id, is_frozen } }.
 */
async function batchFetchStudents(studentIds: number[]) {
  if (studentIds.length === 0) return new Map();
  const unique = Array.from(new Set(studentIds));
  try {
    const { rows } = await query(
      `SELECT s.id, s.status, w.id AS wallet_id, w.is_frozen 
       FROM students s 
       LEFT JOIN wallets w ON s.id = w.student_id 
       WHERE s.id = ANY($1::bigint[])`,
      [unique]
    );
    return new Map(rows.map((s) => [
      parseInt(s.id, 10),
      {
        status: s.status,
        wallets: s.wallet_id ? { id: parseInt(s.wallet_id, 10), is_frozen: s.is_frozen } : null
      }
    ]));
  } catch {
    return null;
  }
}

/**
 * Phase 3: Batch fetch wallet balances using a single query.
 */
async function batchFetchBalances(walletIds: number[]): Promise<Map<number, number>> {
  if (walletIds.length === 0) return new Map();
  const unique = Array.from(new Set(walletIds));
  try {
    const { rows } = await query(
      'SELECT id, get_wallet_balance(id) as balance FROM wallets WHERE id = ANY($1::bigint[])',
      [unique]
    );
    return new Map(rows.map((r) => [parseInt(r.id, 10), parseFloat(r.balance)]));
  } catch {
    return new Map();
  }
}

/**
 * Process a single student's order group.
 * Wraps everything in a proper PostgreSQL transaction.
 */
async function processStudentOrder(
  sId: number,
  studentOrders: Array<{ student_id: number; item_id: number; qty: number; unit_price: number }>,
  studentMap: Map<number, any>,
  itemMap: Map<number, any>,
  balanceMap: Map<number, number>,
  session_id: number,
  userId: string
): Promise<OrderResult[]> {
  try {
    const student = studentMap.get(sId);
    if (!student || student.status !== 'active') {
      throw new Error('Student not found or inactive');
    }

    const wallet = student.wallets;
    if (!wallet || wallet.is_frozen) {
      throw new Error('Wallet not found or frozen');
    }

    // Build order line items and calculate total
    let totalAmount = 0;
    const orderItemsToCreate: Array<{
      item_id: number; quantity: number; unit_price: number; line_total: number;
    }> = [];
    const stockUpdates: Array<{ id: number; new_stock: number }> = [];
    const itemDescriptions: string[] = [];

    for (const order of studentOrders) {
      const item = itemMap.get(order.item_id);
      if (!item || item.status !== 'active') {
        throw new Error(`Item ID ${order.item_id} not found or inactive`);
      }
      if (item.stock_quantity < order.qty) {
        throw new Error(
          `Out of stock: ${item.name} (has ${item.stock_quantity}, needs ${order.qty})`
        );
      }

      const lineTotal = order.qty * order.unit_price;
      totalAmount += lineTotal;

      orderItemsToCreate.push({
        item_id:    order.item_id,
        quantity:   order.qty,
        unit_price: order.unit_price,
        line_total: lineTotal,
      });
      stockUpdates.push({
        id:        order.item_id,
        new_stock: item.stock_quantity - order.qty,
      });
      itemDescriptions.push(`${item.name} (${order.qty})`);
    }

    // Check balance (use pre-fetched value)
    const balance = balanceMap.get(wallet.id) ?? 0;
    if (balance < totalAmount) {
      throw new Error(
        `Insufficient funds: Balance ₦${balance.toFixed(2)}, Required ₦${totalAmount.toFixed(2)}`
      );
    }

    // ── DB Writes in a single transaction ──
    const orderId = await withTransaction(async (client) => {
      // 1. Create order record
      const { rows: newOrderRows } = await client.query(
        `INSERT INTO orders (student_id, session_id, total_amount, performed_by) 
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [sId, session_id, totalAmount, userId]
      );
      const oId = newOrderRows[0].id;

      // 2. Create order items
      for (const oi of orderItemsToCreate) {
        await client.query(
          `INSERT INTO order_items (order_id, item_id, quantity, unit_price, line_total) 
           VALUES ($1, $2, $3, $4, $5)`,
          [oId, oi.item_id, oi.quantity, oi.unit_price, oi.line_total]
        );
      }

      // 3. Debit transaction
      const description = `Items: ${itemDescriptions.join(', ')} | Order #${oId}`;
      const { rows: txnRows } = await client.query(
        `INSERT INTO transactions 
         (wallet_id, type, amount, status, reference_note, order_id, session_id, performed_by, approved_by, approved_at) 
         VALUES ($1, 'purchase', $2, 'APPROVED', $3, $4, $5, $6, $6, NOW()) RETURNING id`,
        [wallet.id, totalAmount, description, oId, session_id, userId]
      );
      const txnId = txnRows[0].id;

      // 4. Ledger entry
      await client.query(
        `INSERT INTO ledger_entries (wallet_id, entry_type, amount, transaction_id) 
         VALUES ($1, 'debit', $2, $3)`,
        [wallet.id, totalAmount, txnId]
      );

      // 4b. Reconcile cached balance (skipped as column might not exist)
      // await client.query('SELECT fix_balance($1)', [wallet.id]);

      // 5. Stock updates (using row lock SELECT ... FOR UPDATE or just UPDATE)
      for (const u of stockUpdates) {
        // We decrement the stock atomically to prevent race conditions during parallel processing
        const { rowCount } = await client.query(
          `UPDATE items SET stock_quantity = stock_quantity - $1 WHERE id = $2 AND stock_quantity >= $1`,
          [studentOrders.find(o => o.item_id === u.id)?.qty || 0, u.id]
        );
        if (rowCount === 0) {
          throw new Error('Stock update failed due to concurrent modification or insufficient stock');
        }
      }

      return oId;
    });

    // Return success for each item line in this student's order
    return studentOrders.map(o => ({
      student_id: sId,
      item_id:    o.item_id,
      qty:        o.qty,
      status:     'success' as const,
      order_id:   orderId,
    }));

  } catch (e: any) {
    // Return failure for all items in this student's group
    return studentOrders.map(o => ({
      student_id: sId,
      item_id:    o.item_id,
      qty:        o.qty,
      status:     'failed' as const,
      reason:     e.message,
    }));
  }
}

/* ─── Main Route Handler ─────────────────────────────────────────────────── */
export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthContext(req);
    if (!auth) return err('Unauthorized', 'Authentication required', 401);
    if (auth.role !== 'staff' && auth.role !== 'admin') return err('Forbidden', 'Staff or admin role required', 403);

    const body = await req.json().catch(() => null);
    if (!body) return err('BadRequest', 'Invalid JSON body', 400);

    const parsed = processQueueSchema.safeParse(body);
    if (!parsed.success) {
      console.error('Zod Validation Failed for process-queue:', parsed.error.format());
      return Response.json({ 
        error: 'ValidationError', 
        message: 'Unprocessable Entity: Input data did not match the required schema.',
        detail: parsed.error.format(),
        received: body
      }, { status: 422 });
    }

    const { userId } = auth;
    const ip         = getIp(req);
    const queue      = parsed.data;

    // ── Phase 0: Get active session ───────────────────────────────────────
    const session_id = await getActiveSessionId();

    if (!session_id) {
      return err(
        'BadRequest',
        'System Configuration Error: No active academic session found. Please create or set an active session in Settings.',
        400
      );
    }

    // ── Phase 1: Batch pre-fetch all students and items in 2 parallel requests ──
    const studentIds = Array.from(new Set(queue.map(o => o.student_id)));
    const itemIds    = Array.from(new Set(queue.map(o => o.item_id)));

    const [studentMap, itemMap] = await Promise.all([
      batchFetchStudents(studentIds),
      batchFetchItems(itemIds),
    ]);

    if (!studentMap) return err('DatabaseError', 'Failed to fetch student data', 500);
    if (!itemMap)    return err('DatabaseError', 'Failed to fetch item data',    500);

    // ── Phase 2: Batch pre-fetch wallet balances (parallel) ──────────────
    const walletIds = studentIds
      .map(sid => studentMap.get(sid)?.wallets?.id)
      .filter((wid): wid is number => !!wid);

    const balanceMap = await batchFetchBalances(walletIds);

    // ── Phase 3: Group queue by student ──────────────────────────────────
    const grouped = queue.reduce((acc, curr) => {
      if (!acc[curr.student_id]) acc[curr.student_id] = [];
      acc[curr.student_id].push(curr);
      return acc;
    }, {} as Record<number, typeof queue>);

    // ── Phase 4: Process ALL students in parallel ─────────────────────────
    //   (multiple students processed concurrently; each student's writes are wrapped in a transaction)
    const resultArrays = await Promise.all(
      Object.entries(grouped).map(([studentId, studentOrders]) =>
        processStudentOrder(
          parseInt(studentId, 10),
          studentOrders,
          studentMap,
          itemMap,
          balanceMap,
          session_id,
          userId
        )
      )
    );

    const results: OrderResult[] = resultArrays.flat();

    // ── Audit log summary ─────────────────────────────────────────────────
    const successCount = results.filter(r => r.status === 'success').length;
    const failCount    = results.filter(r => r.status === 'failed').length;

    await writeAuditLog({
      user_id:      userId,
      action:       'RAPID_ORDER_BATCH',
      entity_table: 'orders',
      entity_id:    0,
      new_value:    {
        students:   studentIds.length,
        items:      queue.length,
        success:    successCount,
        failed:     failCount,
        session_id,
      },
      ip_address: ip,
    });

    return ok({ results, summary: { success: successCount, failed: failCount } });
  } catch (error: any) {
    console.error('Unexpected error in process-queue:', error);
    return Response.json({ 
      error: 'InternalError',
      message: error.message,
      stack: error.stack 
    }, { status: 422 }); // Using 422 as requested by user for the debugging phase
  }
}
