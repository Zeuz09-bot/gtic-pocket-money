import { NextResponse } from 'next/server';
import type { UserRole } from '@/types';

// ---- Permission definitions ----
export type PermissionAction =
  | 'manage_students'
  | 'graduate_students'
  | 'bulk_promote'
  | 'credit_wallet'
  | 'debit_wallet'
  | 'manage_items'
  | 'manage_sessions'
  | 'process_orders'
  | 'manage_staff'
  | 'view_audit_trail'
  | 'approve_transactions'
  | 'reject_transactions'
  | 'view_all';

export const PERMISSIONS: Record<UserRole, PermissionAction[]> = {
  staff: [
    'view_all',
    'credit_wallet',
    'debit_wallet',
    'manage_items',
    'manage_sessions',
    'process_orders',
  ],
  admin: [
    'view_all',
    'manage_students',
    'graduate_students',
    'bulk_promote',
    'credit_wallet',
    'debit_wallet',
    'manage_items',
    'manage_sessions',
    'process_orders',
    'manage_staff',
    'view_audit_trail',
    'approve_transactions',
    'reject_transactions',
  ],
};

/**
 * Returns true if the given role may perform the given action.
 * Role comes from the NextAuth session (token.role).
 */
export function canPerform(role: string, action: PermissionAction): boolean {
  if (role !== 'staff' && role !== 'admin') return false;
  return PERMISSIONS[role as UserRole].includes(action);
}

export function hasPermission(role: string, action: PermissionAction): boolean {
  return canPerform(role, action);
}

/**
 * Returns a 401/403 NextResponse if the user does not have the required role,
 * or null if the check passes.
 */
export function requireRole(
  required: UserRole | UserRole[],
  userRole: string | undefined
): NextResponse | null {
  if (!userRole) {
    return new NextResponse(
      JSON.stringify({ error: 'Unauthorized', message: 'Missing role' }),
      { status: 401 }
    );
  }
  const roles = Array.isArray(required) ? required : [required];
  if (!roles.includes(userRole as UserRole)) {
    return new NextResponse(
      JSON.stringify({ error: 'Forbidden', message: 'Insufficient permissions' }),
      { status: 403 }
    );
  }
  return null;
}
