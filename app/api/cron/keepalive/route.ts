import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return new NextResponse(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
  }

  try {
    // Minimal query to keep DB alive
    await query('SELECT 1');
    return NextResponse.json({ success: true, timestamp: new Date().toISOString() });
  } catch (error) {
    return new NextResponse(JSON.stringify({ error: (error as Error).message }), { status: 500 });
  }
}
