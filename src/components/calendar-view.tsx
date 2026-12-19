"use client"

import { useState } from "react"
import Link from "next/link"
import { format, parseISO } from "date-fns"
import { zhCN } from "date-fns/locale"
import { useLiveQuery } from "dexie-react-hooks"
import { Moon } from "lucide-react"

import { DayStrip } from "@/components/day-strip"
import { ExerciseCheckinRow } from "@/components/exercise-checkin-row"
import { PageShell } from "@/components/page-shell"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { useActivePlan, useDayCheckIns } from "@/lib/data-hooks"
import { db } from "@/lib/db"
import { isPlanExpired, localTodayString } from "@/lib/date"
import { useMounted } from "@/lib/use-mounted"

function formatDayHeading(dateStr: string): string {
  return format(parseISO(dateStr), "M月d日 EEE", { locale: zhCN })
}

export function CalendarView() {
  const mounted = useMounted()

  if (!mounted) {
    return null
  }

  return <CalendarContent />
}

function CalendarContent() {
  const plan = useActivePlan()
  const today = localTodayString()
  const [pickedDate, setPickedDate] = useState<string | null>(null)

  const defaultDate = plan
    ? plan.days.some((d) => d.date === today)
      ? today
      : (plan.days[0]?.date ?? null)
    : null
  const selectedDate =
    pickedDate && plan?.days.some((d) => d.date === pickedDate)
      ? pickedDate
      : defaultDate

  const checkIns = useDayCheckIns(plan?.id, selectedDate ?? undefined)

  // 每个训练日是否全部打卡完成（用于日期条 ✓ 角标）
  const completedByDate =
    useLiveQuery(async () => {
      if (!plan) return {} as Record<string, boolean>
      const rows = await db.checkIns
        .where("planId")
        .equals(plan.id)
        .toArray()
      const doneByDate = new Map<string, Set<string>>()
      for (const row of rows) {
        if (!row.done) continue
        let set = doneByDate.get(row.date)
        if (!set) {
          set = new Set()
          doneByDate.set(row.date, set)
        }
        set.add(row.exerciseId)
      }
      const result: Record<string, boolean> = {}
      for (const day of plan.days) {
        if (day.exercises.length === 0) continue
        const doneSet = doneByDate.get(day.date)
        result[day.date] =
          !!doneSet && day.exercises.every((ex) => doneSet.has(ex.id))
      }
      return result
    }, [plan]) ?? {}

  if (!plan) {
    return (
      <PageShell title="本周训练">
        <Card className="mt-6">
          <CardContent className="flex flex-col items-center gap-4 px-6 py-6 text-center">
            <h2 className="text-2xl font-semibold tracking-tight">
              还没有训练计划
            </h2>
            <p className="text-sm text-muted-foreground">
              生成一份专属的一周计划，开始打卡吧。
            </p>
            <Button size="lg" asChild className="mt-2 w-full">
              <Link href="/new">去生成</Link>
            </Button>
          </CardContent>
        </Card>
      </PageShell>
    )
  }

  const selectedDay =
    plan.days.find((d) => d.date === selectedDate) ?? plan.days[0]
  const expired = isPlanExpired(plan.inputs.startDate, today)
  const total = selectedDay.exercises.length
  const doneCount = selectedDay.exercises.filter(
    (ex) => checkIns.get(ex.id)?.done === true
  ).length
  const allDone = total > 0 && doneCount === total
  const progressPercent = total > 0 ? Math.round((doneCount / total) * 100) : 0

  return (
    <PageShell title="本周训练">
      <div className="flex flex-col gap-4">
        {expired && (
          <div
            role="status"
            className="flex flex-col gap-2 rounded-xl border border-primary/50 bg-primary/10 p-3"
          >
            <p className="text-sm font-medium">
              本周计划已到期，生成下周计划？
            </p>
            <Button asChild size="sm" className="w-full">
              <Link href="/new">生成下周计划</Link>
            </Button>
          </div>
        )}
        <DayStrip
          days={plan.days}
          selectedDate={selectedDay.date}
          today={today}
          completedByDate={completedByDate}
          onSelect={setPickedDate}
        />

        <div className="flex flex-col gap-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold">
                {formatDayHeading(selectedDay.date)}
              </h2>
              <p className="text-sm text-muted-foreground">
                {selectedDay.focus}
              </p>
            </div>
            {total > 0 && (
              <div className="shrink-0 text-right">
                <p className="text-sm font-medium">
                  {doneCount}/{total} 完成
                </p>
                {allDone && (
                  <p className="text-xs font-medium text-emerald-500">
                    今日训练完成 💪
                  </p>
                )}
              </div>
            )}
          </div>
          {total > 0 && (
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          )}
        </div>

        {total === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
              <Moon
                className="size-8 text-muted-foreground"
                aria-hidden="true"
              />
              <p className="text-sm text-muted-foreground">
                今天是休息日，好好恢复
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="flex flex-col gap-2">
            {selectedDay.exercises.map((exercise) => (
              <ExerciseCheckinRow
                key={`${selectedDay.date}-${exercise.id}`}
                planId={plan.id}
                date={selectedDay.date}
                exercise={exercise}
                checkIn={checkIns.get(exercise.id)}
              />
            ))}
          </div>
        )}
      </div>
    </PageShell>
  )
}
