import { NextRequest, NextResponse } from 'next/server';
import { getToken } from 'next-auth/jwt';
import { query } from '@/lib/db';
import type { UserRole } from '@/types';

// ---- Standard response helpers ----
export function ok(data: unknown, status = 200) {
  return NextResponse.json({ data }, { status });
}

export function err(error: string, message: string, code = 400) {
  return NextResponse.json({ error, message, code }, { status: code });
}

// ---- Auth extraction ----
// Returns the NextAuth token fields typed and ready to use in API routes.
export async function getAuthContext(req: NextRequest): Promise<{
  userId: string;
  role: UserRole;
} | null> {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
  if (!token?.id || !token?.role) return null;
  return {
    userId: token.id as string,
    role:   token.role as UserRole,
  };
}

// ---- IP helper ----
export function getIp(req: NextRequest): string {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    req.headers.get('x-real-ip') ??
    'unknown'
  );
}

// ---- Active session helper ----
export async function getActiveSessionId(): Promise<number | null> {
  try {
    const result = await query<{ id: number }>(
      'SELECT id FROM academic_sessions WHERE is_active = true LIMIT 1'
    );
    return result.rows[0]?.id ?? null;
  } catch {
    return null;
  }
}

// ---- Audit log helper ----
export async function writeAuditLog(params: {
  user_id:        string;
  action:         string;
  entity_table:   string;
  entity_id:      number;
  previous_value?: Record<string, unknown> | null;
  new_value:      Record<string, unknown>;
  ip_address?:    string;
}): Promise<void> {
  try {
    await query(
      `INSERT INTO audit_logs
         (user_id, action, entity_table, entity_id, previous_value, new_value, ip_address)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        params.user_id,
        params.action,
        params.entity_table,
        params.entity_id,
        params.previous_value ?? null,
        params.new_value,
        params.ip_address ?? null,
      ]
    );
  } catch (err) {
    console.error('writeAuditLog error:', (err as Error).message);
  }
}
