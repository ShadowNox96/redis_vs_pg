import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend, Rate, Counter } from 'k6/metrics';

// ─── Config ───────────────────────────────────────────────────────────────────
const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

// ─── Custom metrics ───────────────────────────────────────────────────────────
const writeDuration   = new Trend('cache_write_duration',   true);
const readDuration    = new Trend('cache_read_duration',    true);
const missDuration    = new Trend('cache_miss_duration',    true);
const writeErrorRate  = new Rate('cache_write_error_rate');
const readErrorRate   = new Rate('cache_read_error_rate');
const totalWrites     = new Counter('cache_total_writes');
const totalReads      = new Counter('cache_total_reads');
const totalMisses     = new Counter('cache_total_misses');

// ─── Stages ───────────────────────────────────────────────────────────────────
export const options = {
  stages: [
    { duration: '15s', target: 10  },  // warm up
    { duration: '30s', target: 50  },  // ramp up
    { duration: '60s', target: 100 },  // stress
    { duration: '30s', target: 50  },  // ramp down
    { duration: '15s', target: 0   },  // cool down
  ],
  thresholds: {
    // 95% de escrituras deben responder en menos de 50ms
    cache_write_duration: ['p(95)<50'],
    // 95% de lecturas deben responder en menos de 20ms
    cache_read_duration:  ['p(95)<20'],
    // tasa de errores menor al 1%
    cache_write_error_rate: ['rate<0.01'],
    cache_read_error_rate:  ['rate<0.01'],
  },
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
function randomKey() {
  return `key:${Math.floor(Math.random() * 10_000)}`;
}

function randomPayload() {
  return JSON.stringify({
    userId: Math.floor(Math.random() * 1_000),
    name: `user_${Math.random().toString(36).substring(7)}`,
    roles: ['admin', 'user'],
    createdAt: new Date().toISOString(),
  });
}

const headers = { 'Content-Type': 'application/json' };

// ─── Write ────────────────────────────────────────────────────────────────────
function testWrite() {
  const key     = randomKey();
  const payload = randomPayload();

  const res = http.post(
    `${BASE_URL}/cache`,
    JSON.stringify({ key: key,value: payload }),
    { headers },
  );

  const ok = check(res, {
    'write status 200|201': (r) => r.status === 200 || r.status === 201,
  });

  writeDuration.add(res.timings.duration);
  writeErrorRate.add(!ok);
  totalWrites.add(1);
}

// ─── Read (hit) ───────────────────────────────────────────────────────────────
function testRead() {
  // Usamos keys que sabemos que existen (rango pequeño)
  const key = `key:${Math.floor(Math.random() * 1_000)}`;

  const res = http.get(`${BASE_URL}/cache/${key}`, { headers });

  const ok = check(res, {
    'read status 200|404': (r) => r.status === 200 || r.status === 404,
  });

  readDuration.add(res.timings.duration);
  readErrorRate.add(!ok);
  totalReads.add(1);
}

// ─── Read (miss) ──────────────────────────────────────────────────────────────
function testCacheMiss() {
  // Keys que casi seguro no existen
  const key = `miss:${Date.now()}:${Math.random()}`;

  const res = http.get(`${BASE_URL}/cache/${key}`, { headers });

  check(res, {
    'miss status 404': (r) => r.status === 404,
  });

  missDuration.add(res.timings.duration);
  totalMisses.add(1);
}

// ─── Main ─────────────────────────────────────────────────────────────────────
export default function () {
  const roll = Math.random();

  if (roll < 0.5) {
    testWrite();       // 50% escrituras
  } else if (roll < 0.85) {
    testRead();        // 35% lecturas (hit)
  } else {
    testCacheMiss();   // 15% lecturas (miss)
  }

  sleep(0.1);
}

// ─── Summary ──────────────────────────────────────────────────────────────────
export function handleSummary(data) {
  const metrics = data.metrics;

  const p50Write  = metrics.cache_write_duration?.values?.['p(50)']?.toFixed(2)  ?? 'N/A';
  const p95Write  = metrics.cache_write_duration?.values?.['p(95)']?.toFixed(2)  ?? 'N/A';
  const p99Write  = metrics.cache_write_duration?.values?.['p(99)']?.toFixed(2)  ?? 'N/A';
  const p50Read   = metrics.cache_read_duration?.values?.['p(50)']?.toFixed(2)   ?? 'N/A';
  const p95Read   = metrics.cache_read_duration?.values?.['p(95)']?.toFixed(2)   ?? 'N/A';
  const p99Read   = metrics.cache_read_duration?.values?.['p(99)']?.toFixed(2)   ?? 'N/A';
  const p50Miss   = metrics.cache_miss_duration?.values?.['p(50)']?.toFixed(2)   ?? 'N/A';
  const p95Miss   = metrics.cache_miss_duration?.values?.['p(95)']?.toFixed(2)   ?? 'N/A';

  const writes    = metrics.cache_total_writes?.values?.count  ?? 0;
  const reads     = metrics.cache_total_reads?.values?.count   ?? 0;
  const misses    = metrics.cache_total_misses?.values?.count  ?? 0;
  const writeErr  = ((metrics.cache_write_error_rate?.values?.rate ?? 0) * 100).toFixed(2);
  const readErr   = ((metrics.cache_read_error_rate?.values?.rate  ?? 0) * 100).toFixed(2);

  const summary = `
╔══════════════════════════════════════════════════════════╗
║              CACHE STRESS TEST — SUMMARY                 ║
╠══════════════════════════════════════════════════════════╣
║  ESCRITURAS          total: ${String(writes).padEnd(28)}║
║    p50 : ${String(p50Write + ' ms').padEnd(10)}  p95 : ${String(p95Write + ' ms').padEnd(10)}  p99 : ${String(p99Write + ' ms').padEnd(7)}║
║    error rate: ${String(writeErr + '%').padEnd(42)}║
╠══════════════════════════════════════════════════════════╣
║  LECTURAS (hit)      total: ${String(reads).padEnd(28)}║
║    p50 : ${String(p50Read + ' ms').padEnd(10)}  p95 : ${String(p95Read + ' ms').padEnd(10)}  p99 : ${String(p99Read + ' ms').padEnd(7)}║
║    error rate: ${String(readErr + '%').padEnd(42)}║
╠══════════════════════════════════════════════════════════╣
║  LECTURAS (miss)     total: ${String(misses).padEnd(28)}║
║    p50 : ${String(p50Miss + ' ms').padEnd(10)}  p95 : ${String(p95Miss + ' ms').padEnd(38)}║
╚══════════════════════════════════════════════════════════╝
`;

  console.log(summary);

  return {
    stdout: summary,
    'summary.json': JSON.stringify(data, null, 2),
  };
}