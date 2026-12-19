import { addDays, format, isValid, parseISO } from "date-fns"

const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/

/** 严格校验完整 YYYY-MM-DD 格式且为真实存在的日历日（含闰年校验） */
export function isValidDateString(value: string): boolean {
  if (!DATE_ONLY_RE.test(value)) return false
  const d = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(value)
}

/** 本地时区的今天日期（YYYY-MM-DD） */
export function localTodayString(now: Date = new Date()): string {
  return format(now, "yyyy-MM-dd")
}

/** 7 天计划的最后一天（startDate + 6 天，本地时区零点边界），非法日期返回 null */
export function planEndDateString(startDate: string): string | null {
  // parseISO 过于宽松（会接受部分日期/周日期/时间戳），先严格校验
  if (!isValidDateString(startDate)) return null
  const start = parseISO(startDate)
  if (!isValid(start)) return null
  // parseISO('YYYY-MM-DD') 按本地时区零点解析，addDays/format 保持本地时区
  return format(addDays(start, 6), "yyyy-MM-dd")
}

/** 今天 >= 计划最后一天 即视为已到期 */
export function isPlanExpired(startDate: string, today: string): boolean {
  const end = planEndDateString(startDate)
  if (!end) return false
  return today >= end
}
