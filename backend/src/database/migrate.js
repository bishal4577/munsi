const fs = require('fs');
const path = require('path');
const { pool, withTransaction } = require('../config/db');

/**
 * Idempotent SQL Migration Runner.
 *
 * Developer Note (Intermediate):
 * Reads all `.sql` files in `src/database/migrations/` in alphabetical order,
 * checks `schema_migrations` to skip already-applied files, and runs each new
 * migration inside its own transaction.
 */
async function runMigrations() {
  const migrationsDir = path.join(__dirname, 'migrations');
  const files = fs
    .readdirSync(migrationsDir)
    .filter((file) => file.endsWith('.sql'))
    .sort();

  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename VARCHAR(255) PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const { rows: appliedRows } = await pool.query('SELECT filename FROM schema_migrations');
  const appliedSet = new Set(appliedRows.map((row) => row.filename));

  for (const file of files) {
    if (appliedSet.has(file)) {
      console.info(`Skipping already-applied migration: ${file}`);
      continue;
    }

    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    await withTransaction(async (client) => {
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [file]);
    });
    console.info(`Applied migration: ${file}`);
  }
}

if (require.main === module) {
  runMigrations()
    .then(async () => {
      await pool.end();
      console.info('All migrations completed.');
    })
    .catch(async (error) => {
      console.error('Migration failed:', error);
      await pool.end();
      process.exit(1);
    });
}

module.exports = { runMigrations };
