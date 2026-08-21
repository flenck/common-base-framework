#!/usr/bin/env node
/**
 * log-stats 命令行入口（骨架版）
 * 当前能力：接收日志文件路径参数，输出文件总行数
 */
import { readFileSync } from 'node:fs';

function main() {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    console.error('用法: node src/cli.js <日志文件路径>');
    process.exit(1);
  }

  const file = args[0];
  let content;
  try {
    content = readFileSync(file, 'utf8');
  } catch (err) {
    console.error(`错误: 无法读取文件 ${file}: ${err.message}`);
    process.exit(1);
  }

  const lines = content.split(/\r?\n/).filter((l) => l.length > 0);
  console.log(`文件 ${file} 总行数: ${lines.length}`);
}

main();
