const { Pool } = require('pg');
const env = require('./env');

/**
 * PostgreSQL Connection Pool Configuration.
 *
 * Developer Note (Intermediate):
 * - Never open a new pg.Client() per HTTP request; use a shared Pool so
 *   connections are reused efficiently across 20-30+ concurrent users.
 * - Always use parameterized queries ($1, $2, ...) to prevent SQL injection.
 * - Use `withTransaction()` whenever an operation touches multiple tables
 *   (e.g., user registration creating settings + account + categories, or
 *   repayment + balance update) so partial writes are rolled back on error.
 */
const sslConfig = env.db.ssl ? { rejectUnauthorized: env.db.sslRejectUnauthorized } : false;

const poolConfig = env.db.connectionString
  ? {
      connectionString: env.db.connectionString,
      min: env.db.poolMin,
      max: env.db.poolMax,
      ssl: sslConfig,
    }
  : {
      host: env.db.host,
      port: env.db.port,
      database: env.db.database,
      user: env.db.user,
      password: env.db.password,
      min: env.db.poolMin,
      max: env.db.poolMax,
      ssl: sslConfig,
    };

const pool = new Pool(poolConfig);

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err);
});

/**
 * Execute a single parameterized SQL query using the connection pool.
 * @param {string} text - Parameterized SQL string
 * @param {Array} [params] - Bound query parameters
 */
async function query(text, params = []) {
  return pool.query(text, params);
}

/**
 * Execute multiple queries atomically inside a PostgreSQL transaction.
 * Automatically commits on success and rolls back on any thrown error.
 * @param {(client: import('pg').PoolClient) => Promise<T>} callback
 * @template T
 * @returns {Promise<T>}
 */
async function withTransaction(callback) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    // Always release the client back to the pool, even if an error occurred.
    client.release();
  }
}

module.exports = {
  pool,
  query,
  withTransaction,
};
