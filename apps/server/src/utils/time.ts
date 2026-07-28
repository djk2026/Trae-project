/**
 * 生成北京时间的 ISO 字符串。
 *
 * 返回形如 "2026-07-15T16:30:00.000+08:00" 的格式，
 * 确保所有后端时间戳统一输出北京时间（UTC+8）。
 */
export function toBeijingISOString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");
  const ms = String(date.getMilliseconds()).padStart(3, "0");
  return `${y}-${m}-${d}T${hh}:${mm}:${ss}.${ms}+08:00`;
}
