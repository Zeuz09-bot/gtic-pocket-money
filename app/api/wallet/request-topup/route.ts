export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
import { NextRequest } from 'next/server';
import { ok, err, getActiveSessionId } from '@/lib/utils/api';
import { query } from '@/lib/db';
import { z } from 'zod';

// Validation schema for public topup request
const publicTopupSchema = z.object({
  student_id: z.string().min(1).max(50),
  amount: z.number().positive().max(9999999.99).refine(
    (val) => Number.isInteger(val * 100),
    { message: 'Amount must have at most 2 decimal places' }
  ),
  reason: z.string().max(500).optional(),
});

// Simple in-memory rate limiter (for production, use Redis)
const rateLimiter = new Map<string, { count: number; resetTime: number }>();

function checkRateLimit(identifier: string, maxRequests = 3, windowMs = 60000): boolean {
  const now = Date.now();
  const record = rateLimiter.get(identifier);

  if (!record || now > record.resetTime) {
    rateLimiter.set(identifier, { count: 1, resetTime: now + windowMs });
    return true;
  }

  if (record.count >= maxRequests) {
    return false;
  }

  record.count++;
  return true;
}

function generateReference(): string {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `TXN-${timestamp}-${random}`;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body) return err('BadRequest', 'Invalid JSON body', 400);

    // Rate limiting by IP
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() 
      ?? req.headers.get('x-real-ip') 
      ?? 'unknown';
    
    if (!checkRateLimit(ip, 5, 60000)) {
      return err('TooManyRequests', 'Too many requests. Please try again later.', 429);
    }

    // Validate input
    const parsed = publicTopupSchema.safeParse(body);
    if (!parsed.success) {
      return err('ValidationError', parsed.error.issues[0].message, 422);
    }

    const { student_id, amount, reason } = parsed.data;

    // 1. Find the student and their wallet
    const { rows: studentRows } = await query(`
      SELECT s.id, s.first_name, s.last_name, w.id AS wallet_id, w.is_frozen
      FROM students s
      LEFT JOIN wallets w ON s.id = w.student_id
      WHERE s.student_id = $1 AND s.status = 'active'
    `, [student_id]);

    const student = studentRows[0];

    if (!student) {
      return err('NotFound', 'Student not found or not active', 404);
    }

    if (!student.wallet_id) {
      return err('NotFound', 'No wallet found for this student', 404);
    }

    if (student.is_frozen) {
      return err('Forbidden', 'Wallet is frozen. Please contact administration.', 403);
    }

    // 2. Check for recent pending topups from same student (prevent spam)
    const fiveMinsAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    const { rows: recentPending } = await query(`
      SELECT id FROM transactions 
      WHERE wallet_id = $1 AND status = 'PENDING' AND type = 'credit' AND created_at >= $2
      LIMIT 1
    `, [student.wallet_id, fiveMinsAgo]);

    if (recentPending.length > 0) {
      return err('Conflict', 'You already have a pending topup request. Please wait for approval.', 409);
    }

    // 3. Get active session
    const activeSessionId = await getActiveSessionId();
    if (!activeSessionId) {
      return err('ServerError', 'No active academic session', 500);
    }

    // 4. Create the transaction with PENDING status
    const reference = generateReference();
    const { rows: txnRows } = await query(`
      INSERT INTO transactions 
      (wallet_id, type, amount, reference_note, reason, performed_by, session_id, status) 
      VALUES ($1, 'credit', $2, $3, $4, NULL, $5, 'PENDING') RETURNING id, created_at
    `, [student.wallet_id, amount, reference, reason || 'Student topup request', activeSessionId]);

    const txn = txnRows[0];

    // 5. Return success with transaction details
    return ok({
      message: 'Topup request submitted successfully',
      transaction: {
        id: txn.id,
        reference,
        amount,
        status: 'PENDING',
        student_name: `${student.first_name} ${student.last_name}`,
        created_at: txn.created_at,
      },
    }, 201);

  } catch (error) {
    console.error('Topup request error:', error);
    return err('ServerError', 'An unexpected error occurred', 500);
  }
}
