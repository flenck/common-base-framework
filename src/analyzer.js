/**
 * 统计分析模块
 * 对解析后的日志条目计算各类统计指标，输出结构化的 stats 对象。
 * 边界情况（空数据、时延缺失）返回 null/0 而非抛错。
 */

/** 排序 Map 为普通对象：数值键按数值升序，字符串键按字典序 */
function toSortedObject(map) {
  const keys = [...map.keys()].sort((a, b) => {
    const na = Number(a);
    const nb = Number(b);
    if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
    return String(a) < String(b) ? -1 : 1;
  });
  const out = {};
  for (const k of keys) out[k] = map.get(k);
  return out;
}

/** 取 Top N：按计数降序，计数相同按 key 升序 */
function topN(map, n) {
  return [...map.entries()]
    .sort((a, b) => b[1] - a[1] || (String(a[0]) < String(b[0]) ? -1 : 1))
    .slice(0, n)
    .map(([key, count]) => ({ key, count }));
}

/** nearest-rank 分位数 */
function percentile(sortedAsc, p) {
  const idx = Math.min(sortedAsc.length - 1, Math.max(0, Math.ceil(p * sortedAsc.length) - 1));
  return sortedAsc[idx];
}

const round3 = (x) => Math.round(x * 1000) / 1000;
const round6 = (x) => Math.round(x * 1e6) / 1e6;

/**
 * 分析日志条目
 * @param {Array} entries parseLogLine 解析出的日志条目数组
 * @param {Object} [options]
 * @param {number} [options.invalidLines=0] 未能解析被跳过的行数
 * @param {number} [options.top=10] Top N 数量
 * @returns {Object} 统计结果
 */
export function analyze(entries, { invalidLines = 0, top = 10 } = {}) {
  const total = entries.length;
  const ipCounts = new Map();
  const pathCounts = new Map();
  const methodCounts = new Map();
  const statusCounts = new Map();
  const respTimes = [];

  let totalBytes = 0;
  let errors = 0;
  let firstMs = null;
  let lastMs = null;

  for (const e of entries) {
    ipCounts.set(e.ip, (ipCounts.get(e.ip) || 0) + 1);
    if (e.path) pathCounts.set(e.path, (pathCounts.get(e.path) || 0) + 1);
    if (e.method) methodCounts.set(e.method, (methodCounts.get(e.method) || 0) + 1);
    statusCounts.set(e.status, (statusCounts.get(e.status) || 0) + 1);
    totalBytes += e.bytes;
    if (e.status >= 400) errors += 1;

    if (e.time) {
      const t = e.time.getTime();
      if (firstMs === null || t < firstMs) firstMs = t;
      if (lastMs === null || t > lastMs) lastMs = t;
    }
    if (e.requestTime !== null) respTimes.push(e.requestTime);
  }

  const timeSpan =
    firstMs !== null && lastMs !== null ? (lastMs - firstMs) / 1000 : null;

  let responseTime = null;
  if (respTimes.length > 0) {
    const sorted = [...respTimes].sort((a, b) => a - b);
    const sum = respTimes.reduce((acc, x) => acc + x, 0);
    responseTime = {
      count: respTimes.length,
      avg: round3(sum / respTimes.length),
      p50: round3(percentile(sorted, 0.5)),
      p95: round3(percentile(sorted, 0.95)),
      p99: round3(percentile(sorted, 0.99)),
      max: round3(sorted[sorted.length - 1]),
    };
  }

  return {
    totalRequests: total,
    uniqueIPs: ipCounts.size,
    totalBytes,
    errors,
    errorRate: total > 0 ? round6(errors / total) : 0,
    qps: total > 0 && timeSpan !== null && timeSpan > 0 ? round3(total / timeSpan) : null,
    timeSpan,
    timeRange:
      firstMs !== null
        ? { first: new Date(firstMs).toISOString(), last: new Date(lastMs).toISOString() }
        : null,
    statusDistribution: toSortedObject(statusCounts),
    methodDistribution: toSortedObject(methodCounts),
    topIPs: topN(ipCounts, top),
    topPaths: topN(pathCounts, top),
    responseTime,
    invalidLines,
  };
}
