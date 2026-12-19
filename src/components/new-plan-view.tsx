"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Controller, useForm, useWatch, type FieldErrors } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { format, getDay, parseISO } from "date-fns"
import { CircleAlert, Loader2 } from "lucide-react"
import { z } from "zod"

import { PageShell } from "@/components/page-shell"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/components/ui/toggle-group"
import { savePlan } from "@/lib/data-hooks"
import {
  AGE_RANGE_OPTIONS,
  DAYS_PER_WEEK_OPTIONS,
  EQUIPMENT_OPTIONS,
  EXPERIENCE_OPTIONS,
  FOCUS_MUSCLE_OPTIONS,
  GENDER_OPTIONS,
  GOAL_OPTIONS,
  SESSION_MINUTES_OPTIONS,
  summarizeInputs,
  type LabelOption,
} from "@/lib/labels"
import { useUIStore } from "@/lib/store"
import type { Day, PlanInputs } from "@/lib/types"
import { useMounted } from "@/lib/use-mounted"
import { planInputsSchema, type GenerateResponse } from "@/lib/validation"

type Phase = "form" | "generating" | "preview" | "error"
type ErrorCode = Extract<GenerateResponse, { ok: false }>["error"]
type PlanFormValues = z.infer<typeof planInputsSchema>

const ERROR_VIEW: Record<
  ErrorCode,
  { message: string; action: "retry" | "back" | "reenter"; backLabel?: string }
> = {
  invalid_code: { message: "邀请码无效，请重新进入", action: "reenter" },
  rate_limit: {
    message: "今日生成额度已用完，明天再来",
    action: "back",
    backLabel: "返回",
  },
  too_long: {
    message: "伤病说明太长了，精简一下再试",
    action: "back",
    backLabel: "返回修改",
  },
  bad_input: {
    message: "表单有项没填对，请检查",
    action: "back",
    backLabel: "返回修改",
  },
  llm_timeout: { message: "生成超时了，再试一次", action: "retry" },
  llm_error: { message: "生成失败，请重试", action: "retry" },
  llm_bad_json: { message: "生成失败，请重试", action: "retry" },
  zod: { message: "生成失败，请重试", action: "retry" },
  config: { message: "生成失败，请重试", action: "retry" },
}

const WEEKDAY_LABELS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"]

function todayString(): string {
  return format(new Date(), "yyyy-MM-dd")
}

function formatDayLabel(dateStr: string): string {
  const d = parseISO(dateStr)
  return `${format(d, "M月d日")} ${WEEKDAY_LABELS[getDay(d)]}`
}

function fieldError(
  errors: FieldErrors<PlanFormValues>,
  name: keyof PlanFormValues
): string | undefined {
  const err = errors[name]
  if (!err) return undefined
  if (name === "focusMuscles") return "至少选择 1 个重点肌群"
  if (name === "limitations") return "伤病说明不能超过 500 字"
  if (name === "startDate") {
    return typeof err.message === "string" && err.message
      ? err.message
      : "请选择有效的开始日期"
  }
  return typeof err.message === "string" && err.message
    ? err.message
    : "请检查此项"
}

function Field({
  label,
  htmlFor,
  error,
  children,
}: {
  label: string
  htmlFor?: string
  error?: string
  children: React.ReactNode
}) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={htmlFor} className="text-sm font-medium">
        {label}
      </Label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  )
}

function RadioCardGroup({
  name,
  options,
  value,
  onChange,
}: {
  name: string
  options: LabelOption[]
  value: string
  onChange: (value: string) => void
}) {
  return (
    <RadioGroup value={value} onValueChange={onChange} className="grid gap-2">
      {options.map((opt) => (
        <Label
          key={opt.value}
          htmlFor={`${name}-${opt.value}`}
          className="flex cursor-pointer items-center gap-3 rounded-lg border border-border bg-card/40 p-3 transition-colors has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5"
        >
          <RadioGroupItem id={`${name}-${opt.value}`} value={opt.value} />
          <span className="text-sm">{opt.label}</span>
        </Label>
      ))}
    </RadioGroup>
  )
}

export function NewPlanView() {
  const mounted = useMounted()

  if (!mounted) {
    return null
  }

  return <NewPlanFlow />
}

function NewPlanFlow() {
  const router = useRouter()
  const [phase, setPhase] = useState<Phase>("form")
  const [submittedInputs, setSubmittedInputs] = useState<PlanInputs | null>(null)
  const [previewDays, setPreviewDays] = useState<Day[] | null>(null)
  const [errorState, setErrorState] = useState<{
    code: ErrorCode
    message: string
  } | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const today = todayString()
  const form = useForm<PlanFormValues>({
    resolver: zodResolver(planInputsSchema),
    defaultValues: {
      gender: "male",
      ageRange: "26-35",
      experience: "novice",
      daysPerWeek: 4,
      sessionMinutes: 60,
      goal: "hypertrophy",
      focusMuscles: ["chest"],
      equipment: "free_weights",
      limitations: "",
      startDate: today,
    },
  })
  const { errors, isSubmitting } = form.formState
  const limitationsValue =
    useWatch({ control: form.control, name: "limitations" }) ?? ""

  const requestPlan = async (input: PlanInputs) => {
    setSubmittedInputs(input)
    setSaveError(null)
    setErrorState(null)
    setPhase("generating")
    try {
      const inviteCode = useUIStore.getState().inviteCode ?? ""
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-invite-code": inviteCode,
        },
        body: JSON.stringify({ inputs: input }),
      })
      const data = (await res.json().catch(() => null)) as
        | GenerateResponse
        | null
      if (res.ok && data?.ok) {
        setPreviewDays(data.days)
        setPhase("preview")
        return
      }
      const code: ErrorCode =
        data && data.ok === false ? data.error : "llm_error"
      const view = ERROR_VIEW[code] ?? ERROR_VIEW.llm_error
      setErrorState({ code, message: view.message })
      setPhase("error")
    } catch {
      setErrorState({
        code: "llm_error",
        message: ERROR_VIEW.llm_error.message,
      })
      setPhase("error")
    }
  }

  const onSubmit = form.handleSubmit(async (values) => {
    // 提交前用 planInputsSchema 兜底校验
    const parsed = planInputsSchema.safeParse(values)
    if (!parsed.success) {
      const first = parsed.error.issues[0]
      const field = first?.path?.[0]
      if (typeof field === "string" && field in values) {
        form.setError(field as keyof PlanFormValues, {
          type: "manual",
          message: first.message,
        })
      }
      return
    }
    await requestPlan(parsed.data)
  })

  const handleBackToForm = () => {
    if (submittedInputs) {
      form.reset(submittedInputs as PlanFormValues)
    }
    setErrorState(null)
    setPhase("form")
  }

  const handleConfirm = async () => {
    if (!submittedInputs || !previewDays || saving) return
    setSaving(true)
    setSaveError(null)
    try {
      await savePlan({ inputs: submittedInputs, days: previewDays })
      router.push("/calendar")
    } catch {
      setSaving(false)
      setSaveError("保存失败，请重试")
    }
  }

  if (phase === "generating") {
    return (
      <PageShell title="生成训练计划">
        <div className="flex flex-col items-center justify-center gap-3 py-24 text-center">
          <Loader2
            className="size-8 animate-spin text-primary"
            aria-hidden="true"
          />
          <p className="text-sm font-medium">正在根据你的条件排训练…</p>
          <p className="text-xs text-muted-foreground">通常需要几秒钟</p>
        </div>
      </PageShell>
    )
  }

  if (phase === "error" && errorState) {
    const view = ERROR_VIEW[errorState.code] ?? ERROR_VIEW.llm_error
    return (
      <PageShell title="生成训练计划">
        <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
          <CircleAlert
            className="size-10 text-destructive"
            aria-hidden="true"
          />
          <p className="text-sm font-medium">{errorState.message}</p>
          {view.action === "retry" && (
            <Button
              onClick={() => {
                if (submittedInputs) void requestPlan(submittedInputs)
              }}
            >
              重试
            </Button>
          )}
          {view.action === "back" && (
            <Button variant="outline" onClick={handleBackToForm}>
              {view.backLabel ?? "返回修改"}
            </Button>
          )}
          {view.action === "reenter" && (
            <Button
              onClick={() => {
                useUIStore.getState().clearInviteCode()
                window.location.reload()
              }}
            >
              重新进入
            </Button>
          )}
        </div>
      </PageShell>
    )
  }

  if (phase === "preview" && previewDays && submittedInputs) {
    return (
      <PageShell title="生成训练计划">
        <div className="pb-24">
          <h2 className="text-xl font-semibold">为你生成的一周计划</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {summarizeInputs(submittedInputs)}
          </p>
          <div className="mt-4 flex flex-col gap-3">
            {previewDays.map((day) => {
              const isRest =
                day.restDay === true || day.exercises.length === 0
              return (
                <Card
                  key={day.date}
                  className={isRest ? "opacity-60" : undefined}
                >
                  <CardHeader>
                    <CardTitle className="text-base">
                      {formatDayLabel(day.date)}
                      <span className="text-muted-foreground">
                        {" "}
                        · {day.focus}
                      </span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {isRest ? (
                      <p className="text-center text-sm text-muted-foreground">
                        休息日
                      </p>
                    ) : (
                      <div className="flex flex-col gap-3">
                        {day.exercises.map((ex) => (
                          <div
                            key={ex.id}
                            className="border-b border-border/50 pb-3 last:border-0 last:pb-0"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="font-semibold">
                                {ex.name}
                              </span>
                              <span className="shrink-0 text-xs text-muted-foreground">
                                {ex.sets}组 × {ex.reps}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">
                              休息{ex.restSeconds}秒
                            </p>
                            {ex.notes && (
                              <p className="mt-1 text-xs text-muted-foreground">
                                {ex.notes}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              )
            })}
          </div>
          {saveError && (
            <p className="mt-3 text-center text-xs text-destructive">
              {saveError}
            </p>
          )}
        </div>
        <div className="fixed bottom-14 left-0 right-0 z-30 mx-auto flex max-w-md gap-2 border-t border-border bg-background/95 px-4 py-3 backdrop-blur-md">
          <Button
            variant="outline"
            className="flex-1"
            disabled={saving}
            onClick={() => {
              if (submittedInputs) void requestPlan(submittedInputs)
            }}
          >
            整体重新生成
          </Button>
          <Button
            className="flex-1"
            disabled={saving}
            onClick={() => {
              void handleConfirm()
            }}
          >
            {saving ? "保存中…" : "确认,加入日历"}
          </Button>
        </div>
      </PageShell>
    )
  }

  return (
    <PageShell title="生成训练计划">
      <form onSubmit={onSubmit} className="flex flex-col gap-5 pb-24">
        <Field label="性别" error={fieldError(errors, "gender")}>
          <Controller
            control={form.control}
            name="gender"
            render={({ field }) => (
              <ToggleGroup
                type="single"
                variant="outline"
                value={field.value}
                onValueChange={(value) => {
                  if (value) field.onChange(value)
                }}
                className="grid w-full grid-cols-3 gap-2"
              >
                {GENDER_OPTIONS.map((opt) => (
                  <ToggleGroupItem
                    key={opt.value}
                    value={opt.value}
                    className="h-9 w-full data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
                  >
                    {opt.label}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            )}
          />
        </Field>

        <Field label="年龄段" htmlFor="ageRange" error={fieldError(errors, "ageRange")}>
          <Controller
            control={form.control}
            name="ageRange"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id="ageRange" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {AGE_RANGE_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </Field>

        <Field label="训练经验" error={fieldError(errors, "experience")}>
          <Controller
            control={form.control}
            name="experience"
            render={({ field }) => (
              <RadioCardGroup
                name="experience"
                options={EXPERIENCE_OPTIONS}
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
        </Field>

        <Field
          label="每周训练天数"
          error={fieldError(errors, "daysPerWeek")}
        >
          <Controller
            control={form.control}
            name="daysPerWeek"
            render={({ field }) => (
              <ToggleGroup
                type="single"
                variant="outline"
                value={String(field.value)}
                onValueChange={(value) => {
                  if (value) field.onChange(Number(value))
                }}
                className="grid w-full grid-cols-7 gap-1"
              >
                {DAYS_PER_WEEK_OPTIONS.map((n) => (
                  <ToggleGroupItem
                    key={n}
                    value={String(n)}
                    className="h-9 w-full px-0 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
                  >
                    {n}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            )}
          />
        </Field>

        <Field
          label="单次时长"
          htmlFor="sessionMinutes"
          error={fieldError(errors, "sessionMinutes")}
        >
          <Controller
            control={form.control}
            name="sessionMinutes"
            render={({ field }) => (
              <Select
                value={String(field.value)}
                onValueChange={(value) => field.onChange(Number(value))}
              >
                <SelectTrigger id="sessionMinutes" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SESSION_MINUTES_OPTIONS.map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {n} 分钟
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </Field>

        <Field label="训练目标" error={fieldError(errors, "goal")}>
          <Controller
            control={form.control}
            name="goal"
            render={({ field }) => (
              <RadioCardGroup
                name="goal"
                options={GOAL_OPTIONS}
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
        </Field>

        <Field
          label="重点肌群（至少选 1 个）"
          error={fieldError(errors, "focusMuscles")}
        >
          <Controller
            control={form.control}
            name="focusMuscles"
            render={({ field }) => (
              <ToggleGroup
                type="multiple"
                variant="outline"
                value={field.value}
                onValueChange={field.onChange}
                className="grid w-full grid-cols-3 gap-2"
              >
                {FOCUS_MUSCLE_OPTIONS.map((opt) => (
                  <ToggleGroupItem
                    key={opt.value}
                    value={opt.value}
                    className="h-9 w-full data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
                  >
                    {opt.label}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            )}
          />
        </Field>

        <Field label="可用器械" error={fieldError(errors, "equipment")}>
          <Controller
            control={form.control}
            name="equipment"
            render={({ field }) => (
              <RadioCardGroup
                name="equipment"
                options={EQUIPMENT_OPTIONS}
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
        </Field>

        <Field
          label="伤病或限制"
          htmlFor="limitations"
          error={fieldError(errors, "limitations")}
        >
          <Textarea
            id="limitations"
            placeholder="例：右肩旧伤、膝盖不能深蹲…（可留空）"
            maxLength={500}
            {...form.register("limitations")}
          />
          <p className="text-right text-xs text-muted-foreground">
            {limitationsValue.length}/500
          </p>
        </Field>

        <Field
          label="开始日期"
          htmlFor="startDate"
          error={fieldError(errors, "startDate")}
        >
          <Input
            id="startDate"
            type="date"
            min={today}
            {...form.register("startDate")}
          />
        </Field>

        <div className="fixed bottom-14 left-0 right-0 z-30 mx-auto max-w-md border-t border-border bg-background/95 px-4 py-3 backdrop-blur-md">
          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={isSubmitting}
          >
            生成训练计划
          </Button>
        </div>
      </form>
    </PageShell>
  )
}
