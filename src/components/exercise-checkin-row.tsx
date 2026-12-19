"use client"

import { useState } from "react"
import { Check, ChevronDown, MessageCircle } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toggleCheckInDone, updateCheckInFields } from "@/lib/data-hooks"
import type { CheckIn, Exercise } from "@/lib/types"

export function ExerciseCheckinRow({
  planId,
  date,
  exercise,
  checkIn,
}: {
  planId: string
  date: string
  exercise: Exercise
  checkIn: CheckIn | undefined
}) {
  const [expanded, setExpanded] = useState(false)
  const [showChatHint, setShowChatHint] = useState(false)
  // 草稿为 null 时显示持久化的值（查询结果异步到达也能自动回填）
  const [weightDraft, setWeightDraft] = useState<string | null>(null)
  const [repsDraft, setRepsDraft] = useState<string | null>(null)
  const [noteDraft, setNoteDraft] = useState<string | null>(null)

  const done = checkIn?.done === true
  const weight =
    weightDraft ??
    (checkIn?.actualWeight !== undefined ? String(checkIn.actualWeight) : "")
  const reps = repsDraft ?? checkIn?.actualReps ?? ""
  const note = noteDraft ?? checkIn?.note ?? ""

  // 每个字段只更新自己：事务内合并当前记录，done/completedAt 不会被 UI 陈旧 props 覆盖
  const persistWeight = () => {
    const weightText = weight.trim()
    const parsedWeight =
      weightText === "" ? undefined : Number(weightText)
    const actualWeight =
      parsedWeight !== undefined &&
      Number.isFinite(parsedWeight) &&
      parsedWeight >= 0
        ? parsedWeight
        : undefined
    void updateCheckInFields(planId, date, exercise.id, {
      actualWeight,
    })
  }

  const persistReps = () => {
    const repsText = reps.trim()
    void updateCheckInFields(planId, date, exercise.id, {
      actualReps: repsText === "" ? undefined : repsText,
    })
  }

  const persistNote = () => {
    const noteText = note.trim()
    void updateCheckInFields(planId, date, exercise.id, {
      note: noteText === "" ? undefined : noteText,
    })
  }

  return (
    <div className="rounded-xl border border-border bg-card">
      <div className="flex items-center gap-1.5 p-3">
        <div className="min-w-0 flex-1">
          <div className="font-semibold">{exercise.name}</div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {exercise.sets}组 × {exercise.reps} · 休息{exercise.restSeconds}秒
          </p>
          {exercise.notes && (
            <p className="mt-1 text-xs text-muted-foreground">
              {exercise.notes}
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 text-muted-foreground"
            aria-label="训练问答"
            aria-expanded={showChatHint}
            onClick={() => setShowChatHint((v) => !v)}
          >
            <MessageCircle className="size-4" aria-hidden="true" />
          </Button>
          <button
            type="button"
            aria-pressed={done}
            aria-label={
              done
                ? `${exercise.name} 已完成，点击取消`
                : `${exercise.name} 标记完成`
            }
            onClick={() => {
              void toggleCheckInDone(planId, date, exercise.id)
            }}
            className={`flex size-10 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
              done
                ? "border-primary bg-primary text-primary-foreground"
                : "border-muted-foreground/40 text-muted-foreground/40 hover:border-primary/60"
            }`}
          >
            <Check
              className="size-5"
              strokeWidth={done ? 3 : 2}
              aria-hidden="true"
            />
          </button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 text-muted-foreground"
            aria-label={expanded ? "收起实际训练数据" : "展开实际训练数据"}
            aria-expanded={expanded}
            onClick={() => setExpanded((v) => !v)}
          >
            <ChevronDown
              className={`size-4 transition-transform ${
                expanded ? "rotate-180" : ""
              }`}
              aria-hidden="true"
            />
          </Button>
        </div>
      </div>

      {showChatHint && (
        <div
          role="status"
          className="mx-3 mb-2 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground"
        >
          训练问答功能下个版本上线
        </div>
      )}

      {expanded && (
        <div className="grid gap-3 border-t border-border p-3">
          <div className="grid grid-cols-2 gap-2">
            <div className="grid gap-1">
              <Label htmlFor={`weight-${exercise.id}`} className="text-xs">
                实际重量 (kg)
              </Label>
              <Input
                id={`weight-${exercise.id}`}
                type="number"
                inputMode="decimal"
                min={0}
                step="0.5"
                placeholder="如 60"
                value={weight}
                onChange={(e) => setWeightDraft(e.target.value)}
                onBlur={persistWeight}
              />
            </div>
            <div className="grid gap-1">
              <Label htmlFor={`reps-${exercise.id}`} className="text-xs">
                实际次数
              </Label>
              <Input
                id={`reps-${exercise.id}`}
                placeholder='如 "8,8,7" 或 "10"'
                value={reps}
                onChange={(e) => setRepsDraft(e.target.value)}
                onBlur={persistReps}
              />
            </div>
          </div>
          <div className="grid gap-1">
            <Label htmlFor={`note-${exercise.id}`} className="text-xs">
              备注
            </Label>
            <Input
              id={`note-${exercise.id}`}
              placeholder="今天感觉如何？"
              value={note}
              onChange={(e) => setNoteDraft(e.target.value)}
              onBlur={persistNote}
            />
          </div>
        </div>
      )}
    </div>
  )
}
