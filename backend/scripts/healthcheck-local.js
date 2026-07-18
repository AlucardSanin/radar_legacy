require('dotenv').config();

const http = require('http');
const net = require('net');
const mysql = require('mysql2/promise');

const BACKEND_HOST = process.env.HEALTH_BACKEND_HOST || '127.0.0.1';
const BACKEND_PORT = Number(process.env.PORT || process.env.HEALTH_BACKEND_PORT || 5000);
const FRONTEND_HOST = process.env.HEALTH_FRONTEND_HOST || '127.0.0.1';
const FRONTEND_PORT = Number(process.env.HEALTH_FRONTEND_PORT || 5173);
const TIMEOUT_MS = Number(process.env.HEALTH_TIMEOUT_MS || 3000);

function checkTcpPort(host, port, label) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;

    const finish = (ok, detail) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve({ label, ok, detail });
    };

    socket.setTimeout(TIMEOUT_MS);
    socket.once('connect', () => finish(true, `${host}:${port} accepting connections`));
    socket.once('timeout', () => finish(false, `${host}:${port} timed out`));
    socket.once('error', (err) => finish(false, `${host}:${port} ${err.message}`));

    socket.connect(port, host);
  });
}

function checkHttp(host, port, label) {
  return new Promise((resolve) => {
    const req = http.request(
      {
        host,
        port,
        path: '/',
        method: 'GET',
        timeout: TIMEOUT_MS,
      },
      (res) => {
        const status = res.statusCode || 0;
        const ok = status >= 200 && status < 500;
        res.resume();
        resolve({
          label,
          ok,
          detail: `${host}:${port} HTTP status ${status}`,
        });
      }
    );

    req.on('timeout', () => {
      req.destroy();
      resolve({ label, ok: false, detail: `${host}:${port} HTTP timeout` });
    });

    req.on('error', (err) => {
      resolve({ label, ok: false, detail: `${host}:${port} HTTP error ${err.message}` });
    });

    req.end();
  });
}

async function checkDb(label) {
  let pool;
  try {
    pool = mysql.createPool({
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'radar_db',
      connectionLimit: 1,
    });

    const [rows] = await pool.query('SELECT 1 AS ok');
    const ok = Array.isArray(rows) && rows[0] && rows[0].ok === 1;
    return { label, ok, detail: ok ? 'DB query SELECT 1 succeeded' : 'DB query returned unexpected result' };
  } catch (err) {
    return { label, ok: false, detail: `DB error ${err.message}` };
  } finally {
    if (pool) {
      await pool.end();
    }
  }
}

async function run() {
  const checks = await Promise.all([
    checkTcpPort(BACKEND_HOST, BACKEND_PORT, 'backend-port'),
    checkTcpPort(FRONTEND_HOST, FRONTEND_PORT, 'frontend-port'),
    checkHttp(BACKEND_HOST, BACKEND_PORT, 'backend-http'),
    checkDb('database'),
  ]);

  let failed = 0;
  console.log('LOCAL HEALTHCHECK RESULTS');
  for (const check of checks) {
    if (!check.ok) failed += 1;
    const status = check.ok ? 'OK' : 'FAIL';
    console.log(`[${status}] ${check.label}: ${check.detail}`);
  }

  if (failed > 0) {
    console.error(`Healthcheck failed with ${failed} issue(s).`);
    process.exit(1);
  }

  console.log('Healthcheck passed.');
}

run().catch((err) => {
  console.error(`Unexpected healthcheck error: ${err.message}`);
  process.exit(1);
});
