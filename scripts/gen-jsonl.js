#!/usr/bin/env node
/**
 * JSONL 过程记录生成器
 *
 * 依据 scripts/rounds.json 中定义的"轮次 -> prompt -> commit"映射,
 * 从 git 历史中提取每轮提交的完整 diff、commit 哈希与提交时间,
 * 按华傲数据笔试考核的 JSONL 标准格式输出过程记录文件。
 *
 * 用法: node scripts/gen-jsonl.js
 * 输出: AI开发考核_杜凡_日志统计分析工具.jsonl (UTF-8, 每行一条 JSON)
 */
import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const { agent_type, dev_language, rounds } = JSON.parse(
  execSync(`cat ${join(ROOT, 'scripts', 'rounds.json')}`, { encoding: 'utf8' })
);

/** git show 输出某次提交的 diff 文本 */
function diffOf(commit) {
  return execSync(`git show --format= --no-ext-diff ${commit}`, {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  });
}

/** 提交时间, 格式 YYYY-MM-DD HH:MM:SS */
function timeOf(commit) {
  const ci = execSync(`git show -s --format=%ci ${commit}`, {
    cwd: ROOT,
    encoding: 'utf8',
  }).trim();
  return ci.slice(0, 19);
}

/** 短哈希 (12 位, 与考核样例风格一致) */
function shortHash(commit) {
  return execSync(`git rev-parse --short=12 ${commit}`, {
    cwd: ROOT,
    encoding: 'utf8',
  }).trim();
}

const lines = rounds.map((r) => {
  const record = {
    round_id: r.round_id,
    prompt_content: r.prompt,
    modify_diff: diffOf(r.commit),
    commit_hash: shortHash(r.commit),
    modify_time: timeOf(r.commit),
    agent_type,
    dev_language,
  };
  return JSON.stringify(record);
});

const out = join(ROOT, 'AI开发考核_杜凡_日志统计分析工具.jsonl');
writeFileSync(out, lines.join('\n') + '\n', 'utf8');
console.log(`已生成 ${out} (${lines.length} 轮)`);
