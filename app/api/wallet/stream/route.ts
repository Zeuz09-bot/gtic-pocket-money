import { NextRequest } from 'next/server';
import { getAuthContext, err } from '@/lib/utils/api';
import { query } from '@/lib/db';

// Force dynamic rendering for SSE endpoint
export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

// SSE endpoint for real-time transaction updates
// Clients can subscribe to receive updates when transactions change status
export async function GET(req: NextRequest) {
  // Add authentication check
  const auth = await getAuthContext(req);
  if (!auth) {
    return err('Unauthorized', 'Authentication required', 401);
  }
  if (auth.role !== 'admin') {
    return err('Forbidden', 'Admin role required', 403);
  }

  const encoder = new TextEncoder();

  // Maximum connection time: 5 minutes (Vercel serverless limit)
  const MAX_CONNECTION_TIME = 5 * 60 * 1000;
  const POLL_INTERVAL = 15000; // 15 seconds (reduced from 5s)
  const KEEP_ALIVE_INTERVAL = 30000; // 30 seconds

  // Create a readable stream for SSE
  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (data: any) => {
        const message = `data: ${JSON.stringify(data)}\n\n`;
        controller.enqueue(encoder.encode(message));
      };

      // Send initial connection message
      sendEvent({ type: 'connected', message: 'SSE connection established' });

      let pollCount = 0;
      const startTime = Date.now();

      // Keep-alive: send a comment every 30 seconds to prevent timeout
      const keepAliveInterval = setInterval(() => {
        if (Date.now() - startTime > MAX_CONNECTION_TIME) {
          controller.close();
          clearInterval(keepAliveInterval);
          clearInterval(pollInterval);
          return;
        }
        controller.enqueue(encoder.encode(': keep-alive\n\n'));
      }, KEEP_ALIVE_INTERVAL);

      // Poll for new pending transactions every 15 seconds
      let lastCheckTime = new Date().toISOString();
      const pollInterval = setInterval(async () => {
        pollCount++;
        
        // Check max connection time
        if (Date.now() - startTime > MAX_CONNECTION_TIME) {
          sendEvent({ type: 'timeout', message: 'Connection timeout - please refresh' });
          clearInterval(keepAliveInterval);
          clearInterval(pollInterval);
          controller.close();
          return;
        }

        try {
          const { rows: newTransactions } = await query(`
            SELECT 
              t.id, t.wallet_id, t.type, t.amount, t.reference_note, t.reason,
              t.performed_by, t.created_at, t.status,
              w.student_id, w.is_frozen,
              s.first_name, s.last_name, s.class_id,
              c.name as class_name
            FROM transactions t
            JOIN wallets w ON t.wallet_id = w.id
            JOIN students s ON w.student_id = s.id
            JOIN classes c ON s.class_id = c.id
            WHERE t.status = 'PENDING'
              AND t.type = 'credit'
              AND t.created_at > $1
            ORDER BY t.created_at DESC
            LIMIT 10
          `, [lastCheckTime]);

          if (newTransactions.length > 0) {
            // Map flat SQL result to the nested shape expected by the frontend
            const formattedTransactions = newTransactions.map((tx: any) => ({
              id: tx.id,
              wallet_id: tx.wallet_id,
              type: tx.type,
              amount: tx.amount,
              reference_note: tx.reference_note,
              reason: tx.reason,
              performed_by: tx.performed_by,
              created_at: tx.created_at,
              status: tx.status,
              wallets: {
                id: tx.wallet_id,
                student_id: tx.student_id,
                is_frozen: tx.is_frozen,
                students: {
                  id: tx.student_id,
                  student_id: tx.student_id,
                  first_name: tx.first_name,
                  last_name: tx.last_name,
                  class_id: tx.class_id,
                  classes: {
                    name: tx.class_name
                  }
                }
              }
            }));

            sendEvent({
              type: 'new_transactions',
              data: formattedTransactions,
              pollCount,
            });
            // Update last check time to the newest transaction
            lastCheckTime = newTransactions[0].created_at;
          }
        } catch (error) {
          console.error('SSE poll error:', error);
          // Don't close connection on poll errors, just log and continue
        }
      }, POLL_INTERVAL);

      // Clean up when client disconnects
      req.signal.addEventListener('abort', () => {
        clearInterval(keepAliveInterval);
        clearInterval(pollInterval);
        try { controller.close(); } catch {}
      });
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}
