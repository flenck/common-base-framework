import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLogLine, parseTimestamp } from '../src/parser.js';

const SAMPLE =
  '127.0.0.1 - frank [10/Oct/2000:13:55:36 -0700] "GET /apache_pb.gif HTTP/1.0" 200 2326 "http://www.example.com/start.html" "Mozilla/4.08 [en] (Win98; I ;Nav)"';

test('解析标准 nginx combined 日志行', () => {
  const e = parseLogLine(SAMPLE);
  assert.ok(e);
  assert.equal(e.ip, '127.0.0.1');
  assert.equal(e.method, 'GET');
  assert.equal(e.path, '/apache_pb.gif');
  assert.equal(e.protocol, 'HTTP/1.0');
  assert.equal(e.status, 200);
  assert.equal(e.bytes, 2326);
  assert.equal(e.referer, 'http://www.example.com/start.html');
  assert.match(e.userAgent, /^Mozilla/);
  assert.equal(e.requestTime, null);
});

test('时区偏移换算正确 (-0700)', () => {
  const e = parseLogLine(SAMPLE);
  assert.equal(e.time.toISOString(), '2000-10-10T20:55:36.000Z');
});

test('+0800 时区换算为 UTC', () => {
  const t = parseTimestamp('30/Jun/2026:10:00:00 +0800');
  assert.equal(t.toISOString(), '2026-06-30T02:00:00.000Z');
});

test('解析 IPv6 地址', () => {
  const line =
    '2001:db8::1 - - [30/Jun/2026:10:00:00 +0800] "GET / HTTP/1.1" 200 100 "-" "curl/8.0"';
  const e = parseLogLine(line);
  assert.equal(e.ip, '2001:db8::1');
  assert.equal(e.status, 200);
});

test('request_time 扩展字段', () => {
  const e = parseLogLine(`${SAMPLE} 0.012`);
  assert.equal(e.requestTime, 0.012);
});

test('非法行返回 null', () => {
  assert.equal(parseLogLine(''), null);
  assert.equal(parseLogLine('garbage line'), null);
  assert.equal(parseLogLine('1.2.3.4 - - "GET / HTTP/1.1" 200'), null);
  assert.equal(parseLogLine(null), null);
  assert.equal(parseLogLine('1.2.3.4 - - [not-a-date] "GET / HTTP/1.1" 200 100 "-" "-"'), null);
});
