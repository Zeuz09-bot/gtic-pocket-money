export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
import { NextRequest } from 'next/server';
import { ok, err, getAuthContext, getIp, writeAuditLog } from '@/lib/utils/api';
import { createItemSchema } from '@/lib/validations/schemas';
import { query } from '@/lib/db';

export async function GET(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) return err('Unauthorized', 'Authentication required', 401);

  const statusFilter = req.nextUrl.searchParams.get('status') ?? 'active';

  try {
    const { rows: data } = await query(
      'SELECT * FROM items WHERE status = $1 ORDER BY name',
      [statusFilter]
    );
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

  const parsed = createItemSchema.safeParse(body);
  if (!parsed.success) return err('ValidationError', parsed.error.message, 422);

  const { userId } = auth;
  const ip = getIp(req);

  try {
    const { rows } = await query(
      'INSERT INTO items (name, price, stock_quantity, status) VALUES ($1, $2, $3, $4) RETURNING *',
      [parsed.data.name, parsed.data.price, parsed.data.stock_quantity, parsed.data.status ?? 'active']
    );
    const item = rows[0];

    await writeAuditLog({
      user_id:      userId,
      action:       'ITEM_CREATE',
      entity_table: 'items',
      entity_id:    item.id,
      new_value:    item,
      ip_address:   ip,
    });

    return ok(item, 201);
  } catch (error) {
    const e = error as any;
    if (e.code === '23505') return err('Conflict', 'An active item with this name already exists', 409);
    return err('DatabaseError', e.message, 500);
  }
}
