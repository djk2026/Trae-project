/**
 * Format an ISO timestamp string to Beijing Time display format.
 *
 * Accepts both UTC ISO strings (e.g. "2026-07-15T07:30:00.000Z")
 * and Beijing Time ISO strings (e.g. "2026-07-15T15:30:00+08:00").
 *
 * Returns "2026-07-15 15:30:00 (北京时间)" or "--" on invalid input.
 */
export function formatBeijingTime(isoStr?: string | null): string {
  if (!isoStr) return "--"

  try {
    const date = new Date(isoStr)
    if (isNaN(date.getTime())) return "--"

    // Convert to Beijing Time (UTC+8)
    const bjOffset = 8 * 60 // 8 hours in minutes
    const localOffset = date.getTimezoneOffset() // local offset in minutes
    const bjTime = new Date(date.getTime() + (localOffset + bjOffset) * 60_000)

    const y = bjTime.getFullYear()
    const m = String(bjTime.getMonth() + 1).padStart(2, "0")
    const d = String(bjTime.getDate()).padStart(2, "0")
    const hh = String(bjTime.getHours()).padStart(2, "0")
    const mm = String(bjTime.getMinutes()).padStart(2, "0")
    const ss = String(bjTime.getSeconds()).padStart(2, "0")

    return `${y}-${m}-${d} ${hh}:${mm}:${ss} (北京时间)`
  } catch {
    return "--"
  }
}
