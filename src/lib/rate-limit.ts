// 进程内限额，Vercel 冷启动会清零（MVP 阶段可接受）
type DayBucket = { date: string; count: number }
const buckets = new Map<string, DayBucket>() // key: inviteCode

function todayLocalDate(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

const DAILY_LIMIT = 20

export function tryConsume(inviteCode: string): {
  ok: boolean
  remaining: number
} {
  const today = todayLocalDate()
  const b = buckets.get(inviteCode)
  if (!b || b.date !== today) {
    buckets.set(inviteCode, { date: today, count: 1 })
    return { ok: true, remaining: DAILY_LIMIT - 1 }
  }
  if (b.count >= DAILY_LIMIT) return { ok: false, remaining: 0 }
  b.count += 1
  return { ok: true, remaining: DAILY_LIMIT - b.count }
}
