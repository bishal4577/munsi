/**
 * Munsi Concurrent Load Test (Target: 20–30 concurrent users).
 *
 * Usage:
 *   BASE_URL=http://localhost:5000/api/v1 node src/tests/loadTest.js
 * Or without BASE_URL, starts an ephemeral local Express instance for smoke load testing.
 */
const http = require('http');
const app = require('../app');
const { pool } = require('../config/db');

const CONCURRENT_USERS = Number(process.env.LOAD_CONCURRENCY) || 30;
const REQUESTS_PER_USER = Number(process.env.LOAD_REQUESTS_PER_USER) || 10;

async function run() {
  let server = null;
  let baseUrl = process.env.BASE_URL;

  if (!baseUrl) {
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}/api/v1`;
  }

  const isEphemeralCiSmoke = !process.env.BASE_URL && !process.env.DATABASE_URL;
  const latencies = [];
  let errors = 0;

  const startedAt = Date.now();
  await Promise.all(
    Array.from({ length: CONCURRENT_USERS }, async () => {
      for (let i = 0; i < REQUESTS_PER_USER; i += 1) {
        const reqStart = performance.now();
        try {
          const res = await fetch(`${baseUrl}/health`);
          const ok = isEphemeralCiSmoke ? res.status === 200 || res.status === 503 : res.ok;
          if (!ok) errors += 1;
        } catch {
          errors += 1;
        }
        latencies.push(performance.now() - reqStart);
      }
    })
  );
  const totalMs = Date.now() - startedAt;

  latencies.sort((a, b) => a - b);
  const p95 = latencies[Math.floor(latencies.length * 0.95)] || 0;
  const avg = latencies.reduce((sum, v) => sum + v, 0) / (latencies.length || 1);

  console.info(
    JSON.stringify(
      {
        concurrentUsers: CONCURRENT_USERS,
        totalRequests: latencies.length,
        errors,
        totalDurationMs: totalMs,
        avgLatencyMs: Number(avg.toFixed(2)),
        p95LatencyMs: Number(p95.toFixed(2)),
      },
      null,
      2
    )
  );

  if (server) {
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  }
  if (errors > 0) process.exit(1);
}

run();
