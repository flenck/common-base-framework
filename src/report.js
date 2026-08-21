/**
 * 报告输出模块
 * formatText: 人类可读的分段文本报告
 * formatJson: JSON 序列化输出（支持 pretty）
 */

/** 字节数人类可读格式化 */
export function formatBytes(n) {
  if (!Number.isFinite(n) || n < 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  let v = n;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i += 1;
  }
  return `${v >= 10 || i === 0 ? Math.round(v) : v.toFixed(1)} ${units[i]}`;
}

/** 字符串显示宽度: CJK 全角字符按 2 列计 */
function displayWidth(s) {
  let w = 0;
  for (const ch of s) {
    w += /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]/.test(ch)
      ? 2
      : 1;
  }
  return w;
}

/** 按显示宽度补齐空格 (避免中文标签列错位) */
function padEnd(s, n) {
  return s + ' '.repeat(Math.max(0, n - displayWidth(s)));
}

/** 输出文本报告 */
export function formatText(stats, { top = 10 } = {}) {
  const L = [];
  const line = (k, v) => L.push(`  ${padEnd(k, 14)}: ${v}`);

  L.push('========== 访问日志统计分析报告 ==========');
  if (stats.timeRange) {
    line('时间范围', `${stats.timeRange.first} ~ ${stats.timeRange.last}`);
  } else {
    line('时间范围', '无（无有效时间戳）');
  }
  line('总请求数', String(stats.totalRequests));
  line('独立IP数', String(stats.uniqueIPs));
  line('总流量', formatBytes(stats.totalBytes));
  line('错误请求', `${stats.errors} (${(stats.errorRate * 100).toFixed(2)}%)`);
  line('QPS', stats.qps === null ? 'N/A' : String(stats.qps));
  if (stats.invalidLines > 0) {
    line('跳过行数', `${stats.invalidLines} 行无法解析`);
  }

  if (stats.responseTime) {
    const rt = stats.responseTime;
    L.push('');
    L.push('-- 响应时延 (秒) --');
    L.push(`  样本数: ${rt.count}`);
    L.push(`  平均: ${rt.avg}   p50: ${rt.p50}   p95: ${rt.p95}   p99: ${rt.p99}   最大: ${rt.max}`);
  }

  L.push('');
  L.push('-- 状态码分布 --');
  for (const [code, count] of Object.entries(stats.statusDistribution)) {
    L.push(`  ${code.padStart(3)}: ${count}`);
  }

  L.push('');
  L.push('-- 请求方法分布 --');
  for (const [method, count] of Object.entries(stats.methodDistribution)) {
    L.push(`  ${method.padEnd(6)}: ${count}`);
  }

  L.push('');
  L.push(`-- Top ${top} IP --`);
  for (const { key, count } of stats.topIPs) {
    L.push(`  ${padEnd(key, 39)} ${String(count).padStart(6)}`);
  }

  L.push('');
  L.push(`-- Top ${top} 路径 --`);
  for (const { key, count } of stats.topPaths) {
    const path = displayWidth(key) > 60 ? `${key.slice(0, 54)}...` : key;
    L.push(`  ${padEnd(path, 63)} ${String(count).padStart(6)}`);
  }

  return L.join('\n');
}

/** 输出 JSON 报告 */
export function formatJson(stats, { pretty = false } = {}) {
  return pretty ? JSON.stringify(stats, null, 2) : JSON.stringify(stats);
}
