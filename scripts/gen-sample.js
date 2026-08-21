#!/usr/bin/env node
/**
 * 示例访问日志生成器 (nginx 扩展格式, 含 $request_time)
 * 确定性生成: 使用固定种子的伪随机数, 每次运行结果完全一致
 * 用法: node scripts/gen-sample.js > sample/access.log
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const IPS = [
  '66.249.65.12', '66.249.65.15', '203.0.113.7', '198.51.100.23', '192.0.2.55',
  '10.0.0.1', '10.0.0.2', '10.0.0.3', '172.16.1.10', '172.16.1.20',
];

// [path, 权重]
const PATHS = [
  ['/', 20], ['/api/users', 15], ['/api/orders', 12], ['/api/products', 10],
  ['/static/app.js', 8], ['/static/app.css', 8], ['/login', 6], ['/admin', 3],
  ['/api/v2/export', 5], ['/api/health', 13],
];

const STATUSES = [[200, 80], [301, 5], [404, 10], [500, 5]];

const USERS = ['-', '-', '-', 'admin', 'deploy'];
const REFERERS = ['-', '-', '-', 'https://example.com/', 'https://example.com/products'];

const UAS = [
  'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36',
  'curl/8.5.0',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
];

/** 固定种子伪随机数生成器 (mulberry32) */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function weightedPick(rand, items) {
  const total = items.reduce((acc, [, w]) => acc + w, 0);
  let r = rand() * total;
  for (const [item, w] of items) {
    r -= w;
    if (r < 0) return item;
  }
  return items[0][0];
}

function formatTs(ms) {
  // 日志时区固定为 +0800: 先加上 8 小时得到东八区墙钟时间, 再按 UTC 字段取值
  const d = new Date(ms + 8 * 3600 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getUTCDate())}/${MONTHS[d.getUTCMonth()]}/${d.getUTCFullYear()}:${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())} +0800`;
}

function generate(count = 300) {
  const rand = mulberry32(20260630);
  const lines = [];
  let ts = Date.UTC(2026, 5, 30, 2, 0, 0); // 2026-06-30 10:00:00 +0800

  for (let i = 0; i < count; i += 1) {
    const ip = IPS[Math.floor(rand() * IPS.length)];
    const user = USERS[Math.floor(rand() * USERS.length)];
    const path = weightedPick(rand, PATHS);
    const status = weightedPick(rand, STATUSES);
    const method = ['GET', 'GET', 'GET', 'POST', 'PUT', 'DELETE'][Math.floor(rand() * 6)];
    const bytes = status >= 400 ? Math.floor(rand() * 500) : Math.floor(rand() * 5000);
    const referer = REFERERS[Math.floor(rand() * REFERERS.length)];
    const ua = UAS[Math.floor(rand() * UAS.length)];
    const requestTime = (0.001 + rand() * (status === 500 ? 0.8 : 0.2)).toFixed(3);

    lines.push(
      `${ip} - ${user} [${formatTs(ts)}] "${method} ${path} HTTP/1.1" ${status} ${bytes} "${referer}" "${ua}" ${requestTime}`
    );
    ts += 1000 + Math.floor(rand() * 3) * 1000; // 每秒 1~3 条
  }
  return lines.join('\n') + '\n';
}

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'sample', 'access.log');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, generate(300), 'utf8');
console.log(`已生成 ${out}`);
