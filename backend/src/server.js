const env = require('./config/env');
const { pool } = require('./config/db');
const app = require('./app');
const { startReminderScheduler } = require('./jobs/repaymentReminder.job');

const PORT = env.port;
const HOST = '0.0.0.0';

let reminderTimer = null;

const server = app.listen(PORT, HOST, () => {
  console.info(`Munsi backend listening on ${HOST}:${PORT} (${env.nodeEnv})`);
  if (env.jobs.enableReminderScheduler) {
    reminderTimer = startReminderScheduler();
  } else {
    console.info('Repayment reminder scheduler is disabled (ENABLE_REMINDER_JOB=false).');
  }
});

async function shutdown(signal) {
  console.info(`Received ${signal}. Starting graceful shutdown...`);
  if (reminderTimer) {
    clearInterval(reminderTimer);
  }

  server.close(async () => {
    try {
      await pool.end();
      console.info('PostgreSQL pool closed cleanly.');
    } catch (err) {
      console.error('Error closing PostgreSQL pool:', err.message);
    }
    process.exit(0);
  });

  setTimeout(() => {
    console.error('Graceful shutdown timed out; forcing exit.');
    process.exit(1);
  }, 10000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

module.exports = server;
