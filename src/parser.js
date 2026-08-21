/**
 * 日志行解析模块
 * 支持 nginx combined 日志格式，并兼容末尾可选的 request_time 扩展字段：
 *   $remote_addr - $remote_user [$time_local] "$request" $status $body_bytes_sent "$http_referer" "$http_user_agent" [$request_time]
 * 解析失败返回 null（由调用方跳过该行并计数）。
 */

const MONTHS = {
  Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5,
  Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11,
};

// nginx combined 格式: $remote_addr - $remote_user [$time_local] "$request" $status $body_bytes_sent "$http_referer" "$http_user_agent"
// 注意: IP 与 [时间] 之间是 "-" 和 $remote_user 两个 token, 共三个 \S+ 段
const LINE_RE =
  /^(\S+)\s+\S+\s+\S+\s+\[([^\]]+)\]\s+"([^"]*)"\s+(\d{3})\s+(\d+|-)\s+"([^"]*)"\s+"([^"]*)"(?:\s+(\d+(?:\.\d+)?))?\s*$/;

const REQUEST_RE = /^(\S+)\s+(\S+)(?:\s+(\S+))?$/;

const TIME_RE = /^(\d{2})\/([A-Z][a-z]{2})\/(\d{4}):(\d{2}):(\d{2}):(\d{2})\s+([+-]\d{4})$/;

/**
 * 解析 nginx combined 格式时间戳 "dd/MMM/yyyy:HH:mm:ss +zzzz" 为 Date
 * 注意：先按墙钟时间构造 UTC 毫秒，再减去时区偏移得到真实 UTC 时间。
 */
export function parseTimestamp(str) {
  const m = TIME_RE.exec(str);
  if (!m) return null;
  const month = MONTHS[m[2]];
  if (month === undefined) return null;

  const sign = m[7][0] === '-' ? -1 : 1;
  const offsetMinutes = sign * (Number(m[7].slice(1, 3)) * 60 + Number(m[7].slice(3)));

  const wallTimeMs = Date.UTC(+m[3], month, +m[1], +m[4], +m[5], +m[6]);
  return new Date(wallTimeMs - offsetMinutes * 60000);
}

/**
 * 解析单行访问日志
 * @param {string} line 原始日志行
 * @returns {{ip:string, time:Date, method:string|null, path:string|null,
 *            protocol:string|null, status:number, bytes:number,
 *            referer:string, userAgent:string, requestTime:number|null}|null}
 */
export function parseLogLine(line) {
  if (typeof line !== 'string') return null;

  const m = LINE_RE.exec(line);
  if (!m) return null;

  const [, ip, timeStr, request, status, bytes, referer, userAgent, requestTime] = m;

  const time = parseTimestamp(timeStr);
  if (time === null) return null;

  const req = REQUEST_RE.exec(request);

  return {
    ip,
    time,
    method: req ? req[1] : null,
    path: req ? req[2] : null,
    protocol: req && req[3] ? req[3] : null,
    status: Number(status),
    bytes: bytes === '-' ? 0 : Number(bytes),
    referer,
    userAgent,
    requestTime: requestTime === undefined ? null : Number(requestTime),
  };
}
