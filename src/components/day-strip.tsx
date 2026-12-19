"use client"

import { format, parseISO } from "date-fns"
import { zhCN } from "date-fns/locale"

import type { Day } from "@/lib/types"

export function DayStrip({
  days,
  selectedDate,
  today,
  completedByDate,
  onSelect,
}: {
  days: Day[]
  selectedDate: string
  today: string
  completedByDate: Record<string, boolean>
  onSelect: (date: string) => void
}) {
  return (
    <div className="grid grid-cols-7 gap-1.5" aria-label="本周日期">
      {days.map((day) => {
        const d = parseISO(day.date)
        const selected = day.date === selectedDate
        const isToday = day.date === today
        const isRest = day.exercises.length === 0
        const isDone = completedByDate[day.date] === true
        const fullLabel = format(d, "M月d日 EEE", { locale: zhCN })
        return (
          <button
            key={day.date}
            type="button"
            aria-pressed={selected}
            aria-label={`${fullLabel}${isToday ? "，今天" : ""}${isRest ? "，休息日" : ""}`}
            onClick={() => onSelect(day.date)}
            className={`relative flex flex-col items-center justify-center gap-1 rounded-lg border py-2 text-center transition-colors ${
              selected
                ? "border-primary bg-primary text-primary-foreground"
                : isRest
                  ? "border-border bg-card/40 text-muted-foreground"
                  : "border-border bg-card text-foreground hover:bg-muted/50"
            } ${isToday && !selected ? "border-primary/60 ring-1 ring-primary/30" : ""}`}
          >
            <span className="text-[11px] leading-none">
              {format(d, "EEE", { locale: zhCN })}
            </span>
            <span className="text-sm leading-none font-semibold">
              {format(d, "d")}
            </span>
            {!isRest && (
              <span
                className={`size-1 rounded-full ${
                  selected ? "bg-primary-foreground" : "bg-primary/70"
                }`}
                aria-hidden="true"
              />
            )}
            {isDone && (
              <span
                className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-emerald-500 text-[10px] leading-none text-white"
                aria-label="已完成"
              >
                ✓
              </span>
            )}
            {isToday && (
              <span className="sr-only">今天</span>
            )}
          </button>
        )
      })}
    </div>
  )
}
