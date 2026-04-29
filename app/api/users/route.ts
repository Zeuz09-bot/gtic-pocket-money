export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
import { NextRequest } from 'next/server';
import { ok, err, getAuthContext, writeAuditLog, getIp } from '@/lib/utils/api';
import { query } from '@/lib/db';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';

export async function GET(_req: NextRequest) {
  const auth = await getAuthContext(_req);
  if (!auth) return err('Unauthorized', 'Authentication required', 401);
  if (auth.role !== 'admin') return err('Forbidden', 'Admin role required', 403);

  try {
    const { rows: users } = await query('SELECT * FROM users ORDER BY created_at DESC');

    const mappedUsers = users.map(u => {
      const names = (u.name || '').split(' ');
      const first_name = names[0] || '';
      const last_name = names.slice(1).join(' ') || '';
      
      return {
        id: u.id,
        email: u.email,
        user_metadata: { 
          name: u.name, 
          role: u.role,
          first_name,
          last_name
        },
        app_metadata: { role: u.role },
        last_sign_in_at: null,
        created_at: u.created_at,
        is_active: u.is_active,
      };
    });

    return ok(mappedUsers);
  } catch (error) {
    return err('DatabaseError', `Failed to list users: ${(error as Error).message}`, 500);
  }
}

export async function POST(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) return err('Unauthorized', 'Authentication required', 401);
  if (auth.role !== 'admin') return err('Forbidden', 'Admin role required', 403);

  const body = await req.json().catch(() => null);
  if (!body || !body.name || !body.email || !body.role || !body.password) {
    return err('BadRequest', 'Invalid or incomplete user data provided', 400);
  }

  try {
    const passwordHash = await bcrypt.hash(body.password, 10);
    const newUserId = randomUUID();

    const { rows } = await query(
      `INSERT INTO users (id, email, password_hash, role, name, is_active) 
       VALUES ($1, $2, $3, $4, $5, true) RETURNING *`,
      [newUserId, body.email.toLowerCase().trim(), passwordHash, body.role, body.name]
    );

    const u = rows[0];
    const userResponse = {
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      status: 'Active',
      lastLogin: 'Never'
    };

    return ok(userResponse, 201);
  } catch (error) {
    const e = error as any;
    if (e.code === '23505') return err('Conflict', 'User with this email already exists', 409);
    return err('DatabaseError', `Failed to create user: ${e.message}`, 500);
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) return err('Unauthorized', 'Authentication required', 401);
  if (auth.role !== 'admin') return err('Forbidden', 'Admin role required', 403);

  const { userId } = auth;
  const body = await req.json().catch(() => null);
  if (!body || !body.userId) return err('BadRequest', 'User ID required', 400);

  try {
    const { rows: beforeRows } = await query('SELECT role FROM users WHERE id = $1', [body.userId]);
    const beforeRole = beforeRows[0]?.role;

    if (!beforeRole) return err('NotFound', 'User not found', 404);

    await query('UPDATE users SET role = $1 WHERE id = $2', [body.role || 'staff', body.userId]);

    await writeAuditLog({
      user_id: userId,
      action: 'USER_UPDATE',
      entity_table: 'users',
      entity_id: 0, // audit_logs expects bigint, user id is UUID. We'll use 0 or skip entity_id. 
      // Wait, audit logs entity_id is BIGINT. If it's a UUID we can't store it in entity_id directly!
      // Let's pass 0 and put the UUID in new_value.
      previous_value: { role: beforeRole, user_uuid: body.userId },
      new_value: { role: body.role || 'staff', user_uuid: body.userId },
      ip_address: getIp(req),
    });

    return ok({ success: true });
  } catch (error) {
    return err('DatabaseError', `Failed to update user: ${(error as Error).message}`, 500);
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) return err('Unauthorized', 'Authentication required', 401);
  if (auth.role !== 'admin') return err('Forbidden', 'Admin role required', 403);

  const { userId } = auth;
  const body = await req.json().catch(() => null);
  if (!body || !body.userId) return err('BadRequest', 'User ID required', 400);

  try {
    // Instead of hard deleting, we could deactivate or delete. The original Supabase did hard delete.
    await query('DELETE FROM users WHERE id = $1', [body.userId]);

    await writeAuditLog({
      user_id: userId,
      action: 'USER_DELETE',
      entity_table: 'users',
      entity_id: 0, // Since entity_id is BIGINT and userId is UUID
      previous_value: { deleted: true, user_uuid: body.userId },
      new_value: {},
      ip_address: getIp(req),
    });

    return ok({ success: true });
  } catch (error) {
    return err('DatabaseError', `Failed to delete user: ${(error as Error).message}`, 500);
  }
}
