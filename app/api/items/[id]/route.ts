export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
import { NextRequest } from 'next/server';
import { ok, err, getAuthContext, getIp, writeAuditLog } from '@/lib/utils/api';
import { updateItemSchema } from '@/lib/validations/schemas';
import { query } from '@/lib/db';

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await getAuthContext(req);
  if (!auth) return err('Unauthorized', 'Authentication required', 401);
  if (auth.role !== 'staff' && auth.role !== 'admin') return err('Forbidden', 'Staff or admin role required', 403);

  const id = parseInt(params.id, 10);
  if (isNaN(id)) return err('BadRequest', 'Invalid item id', 400);

  const body = await req.json().catch(() => null);
  if (!body) return err('BadRequest', 'Invalid JSON body', 400);

  const parsed = updateItemSchema.safeParse(body);
  if (!parsed.success) return err('ValidationError', parsed.error.message, 422);

  const { userId } = auth;
  const ip = getIp(req);

  try {
    const { rows: beforeRows } = await query('SELECT * FROM items WHERE id = $1', [id]);
    const before = beforeRows[0];
    if (!before) return err('NotFound', 'Item not found', 404);

    const updateFields = [];
    const values = [];
    let idx = 1;

    if (parsed.data.name !== undefined) {
      updateFields.push(`name = $${idx++}`);
      values.push(parsed.data.name);
    }
    if (parsed.data.price !== undefined) {
      updateFields.push(`price = $${idx++}`);
      values.push(parsed.data.price);
    }
    if (parsed.data.stock_quantity !== undefined) {
      updateFields.push(`stock_quantity = $${idx++}`);
      values.push(parsed.data.stock_quantity);
    }
    if (parsed.data.status !== undefined) {
      updateFields.push(`status = $${idx++}`);
      values.push(parsed.data.status);
    }

    if (updateFields.length === 0) {
      return ok(before); // Nothing to update
    }

    values.push(id);
    const { rows: afterRows } = await query(
      `UPDATE items SET ${updateFields.join(', ')} WHERE id = $${idx} RETURNING *`,
      values
    );
    const item = afterRows[0];

    await writeAuditLog({
      user_id:        userId,
      action:         'ITEM_UPDATE',
      entity_table:   'items',
      entity_id:      id,
      previous_value: before,
      new_value:      item,
      ip_address:     ip,
    });

    return ok(item);
  } catch (error) {
    const e = error as any;
    if (e.code === '23505') return err('Conflict', 'An active item with this name already exists', 409);
    return err('DatabaseError', e.message, 500);
  }
}
