"use client"

import { addDays, isSameDay, startOfWeek } from "date-fns"

import { PageShell } from "@/components/page-shell"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { useMounted } from "@/lib/use-mounted"

const WEEKDAY_LABELS = [
  "周一",
  "周二",
  "周三",
  "周四",
  "周五",
  "周六",
  "周日",
] as const

interface DayCell {
  label: string
  date: Date | null
  isToday: boolean
}

function buildWeek(): DayCell[] {
  const today = new Date()
  const monday = startOfWeek(today, { weekStartsOn: 1 })
  return WEEKDAY_LABELS.map((label, index) => {
    const date = addDays(monday, index)
    return { label, date, isToday: isSameDay(date, today) }
  })
}

export function CalendarView() {
  const mounted = useMounted()
  const cells: DayCell[] = mounted
    ? buildWeek()
    : WEEKDAY_LABELS.map((label) => ({ label, date: null, isToday: false }))

  return (
    <PageShell title="本周训练">
      <div className="flex flex-col gap-3">
        {cells.map((cell) => (
          <Card
            key={cell.label}
            className={`flex h-[60px] flex-row items-center justify-between gap-0 px-4 py-0 ${
              cell.isToday ? "border-primary/60 ring-1 ring-primary/30" : ""
            }`}
          >
            <div className="flex flex-col">
              <span className="text-sm font-medium">{cell.label}</span>
              {cell.date && (
                <span className="text-xs text-muted-foreground">
                  {cell.date.getMonth() + 1}月{cell.date.getDate()}日
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {cell.isToday && <Badge variant="secondary">今天</Badge>}
              <span className="text-muted-foreground">—</span>
            </div>
          </Card>
        ))}
      </div>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        暂无活跃训练计划。
      </p>
    </PageShell>
  )
}
