import { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';

// Single pool instance, reused across requests.
// Lazy — no connection is opened until the first query.
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // Keep a small pool; Next.js serverless-style concurrency doesn't need large pools.
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => {
  console.error('Unexpected idle pg client error:', err.message);
});

/**
 * Run a single parameterised query against the pool.
 */
export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<QueryResult<T>> {
  return pool.query<T>(text, params);
}

/**
 * Run multiple queries inside a single transaction.
 * Automatically rolls back on any error.
 *
 * @example
 *   await withTransaction(async (client) => {
 *     await client.query('INSERT INTO ...', [...]);
 *     await client.query('UPDATE ...', [...]);
 *   });
 */
export async function withTransaction<T>(
  callback: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export default pool;
