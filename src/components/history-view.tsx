"use client"

import { format, isValid, parseISO } from "date-fns"
import { zhCN } from "date-fns/locale"
import { Inbox } from "lucide-react"

import { PageShell } from "@/components/page-shell"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { useArchivedPlans } from "@/lib/data-hooks"
import { summarizeInputs } from "@/lib/labels"
import type { Day } from "@/lib/types"
import { useMounted } from "@/lib/use-mounted"

function formatDateLabel(dateStr: string, pattern: string): string {
  const d = parseISO(dateStr)
  if (!isValid(d)) return dateStr
  return format(d, pattern, { locale: zhCN })
}

function formatArchivedAt(ms: number | undefined): string {
  if (ms === undefined) return "—"
  return format(new Date(ms), "yyyy-MM-dd HH:mm")
}

function dayOverview(day: Day): string {
  const isRest = day.restDay === true || day.exercises.length === 0
  if (isRest) return day.focus?.trim() ? day.focus : "休息"
  return day.focus
}

export function HistoryView() {
  const mounted = useMounted()

  if (!mounted) {
    return null
  }

  return <HistoryContent />
}

function HistoryContent() {
  const archivedPlans = useArchivedPlans()

  return (
    <PageShell title="历史计划">
      {archivedPlans.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 py-20 text-center">
          <Inbox className="size-10 text-muted-foreground" aria-hidden="true" />
          <p className="text-sm text-muted-foreground">还没有历史计划</p>
          <p className="text-xs text-muted-foreground">
            被新计划替换或主动归档的计划会出现在这里。
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {archivedPlans.map((plan) => (
            <Card key={plan.id}>
              <CardHeader>
                <CardTitle className="text-base">
                  {summarizeInputs(plan.inputs)}
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span>
                    起始：
                    {formatDateLabel(plan.inputs.startDate, "yyyy-MM-dd EEE")}
                  </span>
                  <span>归档：{formatArchivedAt(plan.archivedAt)}</span>
                </div>
                <ul className="flex flex-col gap-1.5 border-t border-border/60 pt-3">
                  {plan.days.map((day) => {
                    const isRest =
                      day.restDay === true || day.exercises.length === 0
                    return (
                      <li
                        key={day.date}
                        className={`flex items-center justify-between gap-3 text-xs ${
                          isRest ? "text-muted-foreground" : "text-foreground"
                        }`}
                      >
                        <span className="shrink-0">
                          {formatDateLabel(day.date, "M月d日 EEE")}
                        </span>
                        <span className="truncate text-right">
                          {dayOverview(day)}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </PageShell>
  )
}
