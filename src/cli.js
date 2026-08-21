#!/usr/bin/env node
/**
 * log-stats 命令行入口
 *
 * 用法:
 *   node src/cli.js <日志文件路径> [选项]
 *   cat access.log | node src/cli.js - [选项]
 *
 * 选项:
 *   --json          输出 JSON 格式结果
 *   --pretty        配合 --json 输出美化后的 JSON
 *   --top <N>       Top N 数量（默认 10）
 *   -h, --help      显示帮助
 *   -v, --version   显示版本
 *
 * 退出码:
 *   0 成功（含部分行无法解析的情况）
 *   1 文件读取失败
 *   2 参数使用错误
 */
import { readFileSync } from 'node:fs';
import { parseLogLine } from './parser.js';
import { analyze } from './analyzer.js';
import { formatText, formatJson } from './report.js';

const VERSION = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8')
).version;

const USAGE = `log-stats v${VERSION} - 访问日志统计分析工具

用法:
  node src/cli.js <日志文件路径> [选项]
  cat access.log | node src/cli.js - [选项]

选项:
  --json           输出 JSON 格式结果
  --pretty         配合 --json 输出美化后的 JSON
  --top <N>        Top N 数量（默认 10）
  -h, --help       显示帮助
  -v, --version    显示版本
`;

/** 解析命令行参数，返回 {file, json, pretty, top, help, version} */
function parseArgs(argv) {
  const opts = { file: null, json: false, pretty: false, top: 10, help: false, version: false };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    switch (arg) {
      case '-h':
      case '--help':
        opts.help = true;
        break;
      case '-v':
      case '--version':
        opts.version = true;
        break;
      case '--json':
        opts.json = true;
        break;
      case '--pretty':
        opts.pretty = true;
        break;
      case '--top': {
        const v = argv[i + 1];
        if (v === undefined) {
          throw new UsageError('--top 需要一个数字参数');
        }
        const n = Number(v);
        if (!Number.isInteger(n) || n <= 0) {
          throw new UsageError(`--top 必须为正整数, 收到: ${v}`);
        }
        opts.top = n;
        i += 1;
        break;
      }
      default:
        if (arg.startsWith('-') && arg !== '-') {
          throw new UsageError(`未知选项: ${arg}`);
        }
        if (opts.file !== null) {
          throw new UsageError(`只能指定一个日志文件，多余参数: ${arg}`);
        }
        opts.file = arg;
    }
  }
  return opts;
}

class UsageError extends Error {}

/** 从文件或 stdin 读取内容 */
function readInput(file) {
  if (file === '-') {
    return readFileSync(0, 'utf8');
  }
  return readFileSync(file, 'utf8');
}

function run(argv) {
  let opts;
  try {
    opts = parseArgs(argv);
  } catch (err) {
    if (err instanceof UsageError) {
      console.error(`错误: ${err.message}\n`);
      console.error(USAGE);
      process.exit(2);
    }
    throw err;
  }

  if (opts.help) {
    console.log(USAGE);
    process.exit(0);
  }
  if (opts.version) {
    console.log(VERSION);
    process.exit(0);
  }
  if (opts.file === null) {
    console.error(`错误: 缺少日志文件参数\n`);
    console.error(USAGE);
    process.exit(2);
  }

  let content;
  try {
    content = readInput(opts.file);
  } catch (err) {
    console.error(`错误: 无法读取文件 ${opts.file}: ${err.message}`);
    process.exit(1);
  }

  const rawLines = content.split(/\r?\n/);
  const nonEmpty = rawLines.filter((l) => l.trim().length > 0);

  const entries = [];
  let invalid = 0;
  for (const line of nonEmpty) {
    const entry = parseLogLine(line);
    if (entry === null) {
      invalid += 1;
    } else {
      entries.push(entry);
    }
  }

  const stats = analyze(entries, { invalidLines: invalid, top: opts.top });

  if (invalid > 0) {
    console.error(`警告: 有 ${invalid} 行无法解析，已跳过`);
  }

  if (opts.json) {
    process.stdout.write(formatJson(stats, { pretty: opts.pretty }) + '\n');
  } else {
    process.stdout.write(formatText(stats, { top: opts.top }) + '\n');
  }
  process.exit(0);
}

run(process.argv.slice(2));
