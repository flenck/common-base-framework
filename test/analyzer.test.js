import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze } from '../src/analyzer.js';

function entry(overrides = {}) {
  return {
    ip: '1.1.1.1',
    time: new Date('2026-06-30T02:00:00Z'),
    method: 'GET',
    path: '/a',
    protocol: 'HTTP/1.1',
    status: 200,
    bytes: 100,
    referer: '-',
    userAgent: 'x',
    requestTime: null,
    ...overrides,
  };
}

test('基本统计正确', () => {
  const entries = [
    entry(),
    entry({ time: new Date('2026-06-30T02:00:05Z'), status: 404, bytes: 50 }),
    entry({ ip: '2.2.2.2', time: new Date('2026-06-30T02:00:10Z'), method: 'POST', path: '/b', status: 200, bytes: 200 }),
    entry({ ip: '3.3.3.3', time: new Date('2026-06-30T02:00:15Z'), status: 500, bytes: 0 }),
  ];
  const s = analyze(entries, { top: 5, invalidLines: 1 });
  assert.equal(s.totalRequests, 4);
  assert.equal(s.uniqueIPs, 3);
  assert.equal(s.totalBytes, 350);
  assert.equal(s.errors, 2);
  assert.equal(s.errorRate, 0.5);
  assert.equal(s.timeSpan, 15);
  assert.equal(s.qps, 0.267);
  assert.deepEqual(s.statusDistribution, { '200': 2, '404': 1, '500': 1 });
  assert.deepEqual(s.methodDistribution, { GET: 3, POST: 1 });
  assert.equal(s.topIPs[0].key, '1.1.1.1');
  assert.equal(s.topIPs[0].count, 2);
  assert.equal(s.topPaths[0].key, '/a');
  assert.equal(s.invalidLines, 1);
});

test('Top N 参数生效且排序稳定', () => {
  const entries = Array.from({ length: 5 }, (_, i) =>
    entry({ ip: `10.0.0.${i + 1}`, path: `/p${i + 1}` })
  );
  entries.push(
    entry({ ip: '10.0.0.1', path: '/p1' }),
    entry({ ip: '10.0.0.2', path: '/p2' })
  );
  const s = analyze(entries, { top: 2 });
  assert.equal(s.topIPs.length, 2);
  assert.equal(s.topIPs[0].key, '10.0.0.1');
  assert.equal(s.topIPs[0].count, 2);
  assert.equal(s.topIPs[1].key, '10.0.0.2');
  assert.equal(s.topPaths.length, 2);
  assert.equal(s.topPaths[0].key, '/p1');
});

test('响应时延分位数 (nearest-rank)', () => {
  const times = [0.01, 0.02, 0.05, 0.1, 0.5];
  const entries = times.map((t, i) =>
    entry({ requestTime: t, time: new Date(2026, 5, 30, 2, 0, i) })
  );
  const s = analyze(entries);
  assert.equal(s.responseTime.count, 5);
  assert.equal(s.responseTime.avg, 0.136);
  assert.equal(s.responseTime.p50, 0.05);
  assert.equal(s.responseTime.p95, 0.5);
  assert.equal(s.responseTime.p99, 0.5);
  assert.equal(s.responseTime.max, 0.5);
});

test('无时延数据时 responseTime 为 null', () => {
  const s = analyze([entry(), entry()]);
  assert.equal(s.responseTime, null);
});

test('空数据返回零值而非抛错', () => {
  const s = analyze([], { top: 10 });
  assert.equal(s.totalRequests, 0);
  assert.equal(s.uniqueIPs, 0);
  assert.equal(s.totalBytes, 0);
  assert.equal(s.qps, null);
  assert.equal(s.timeRange, null);
  assert.deepEqual(s.topIPs, []);
});
