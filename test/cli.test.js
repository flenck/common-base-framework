import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CLI = 'src/cli.js';
const FIXTURE = 'test/fixtures/access.log';

function run(args, input) {
  return spawnSync(process.execPath, [CLI, ...args], {
    cwd: ROOT,
    input,
    encoding: 'utf8',
  });
}

test('文本输出包含核心统计', () => {
  const r = run([FIXTURE]);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /总请求数\s*: 4/);
  assert.match(r.stdout, /Top 10 IP/);
  assert.match(r.stdout, /状态码分布/);
});

test('--json 输出可解析且字段完整', () => {
  const r = run([FIXTURE, '--json']);
  assert.equal(r.status, 0);
  const stats = JSON.parse(r.stdout);
  assert.equal(stats.totalRequests, 4);
  assert.ok(Array.isArray(stats.topIPs));
  assert.ok(stats.statusDistribution);
});

test('--pretty 输出合法且多行 JSON', () => {
  const r = run([FIXTURE, '--json', '--pretty']);
  assert.equal(r.status, 0);
  assert.doesNotThrow(() => JSON.parse(r.stdout));
  assert.ok(r.stdout.includes('\n'));
});

test('--top 控制报告数量', () => {
  const r = run([FIXTURE, '--top', '3']);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /Top 3 IP/);
});

test('文件不存在时退出码为 1 且错误写入 stderr', () => {
  const r = run(['/no/such/file.log']);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /错误/);
});

test('从 stdin 读取 (文件参数为 -)', () => {
  const content = readFileSync(`${ROOT}${FIXTURE}`, 'utf8');
  const r = run(['-'], content);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /总请求数\s*: 4/);
});

test('缺失参数时退出码为 2', () => {
  const r = run([]);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /缺少日志文件参数/);
});

test('未知选项退出码为 2', () => {
  const r = run([FIXTURE, '--bogus']);
  assert.equal(r.status, 2);
});

test('--top 非法值(非数字/0/负数)退出码为 2', () => {
  assert.equal(run([FIXTURE, '--top', 'abc']).status, 2);
  assert.equal(run([FIXTURE, '--top', '0']).status, 2);
  assert.equal(run([FIXTURE, '--top', '-5']).status, 2);
});
