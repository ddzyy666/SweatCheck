import { z } from "zod"

// === 1) 客户端输入（body）===
export const planInputsSchema = z.object({
  gender: z.enum(["male", "female", "other"]),
  ageRange: z.enum(["18-25", "26-35", "36-45", "46+"]),
  experience: z.enum(["novice", "intermediate", "advanced"]),
  daysPerWeek: z.number().int().min(1).max(7),
  sessionMinutes: z
    .number()
    .int()
    .min(30)
    .max(120)
    .refine((v) => v % 15 === 0, {
      message: "sessionMinutes 必须是 15 的倍数",
    }),
  goal: z.enum(["hypertrophy", "fat_loss", "strength"]),
  focusMuscles: z
    .array(
      z.enum([
        "chest",
        "back",
        "legs",
        "shoulders",
        "arms",
        "core",
        "glutes",
      ])
    )
    .min(1)
    .max(7),
  equipment: z.enum(["free_weights", "machines_only", "home_dumbbells"]),
  limitations: z.string().max(500),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, {
      message: "startDate 格式必须是 YYYY-MM-DD",
    })
    .refine(
      (s) => {
        const d = new Date(`${s}T00:00:00Z`)
        return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s)
      },
      { message: "startDate 不是一个真实存在的日期" }
    ),
})

export const generateRequestSchema = z.object({
  inputs: planInputsSchema,
})

// === 2) LLM 返回的原始 Plan（模型不负责生成 exercise id）===
export const llmExerciseSchema = z.object({
  name: z.string().min(1).max(60),
  sets: z.number().int().min(1).max(10),
  reps: z.string().min(1).max(20),
  restSeconds: z.number().int().min(0).max(600),
  notes: z.string().max(200).optional(),
})

export const llmDaySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  focus: z.string().min(1).max(40),
  restDay: z.boolean().optional(),
  exercises: z.array(llmExerciseSchema),
})

export const llmPlanSchema = z.object({
  days: z.array(llmDaySchema).length(7),
})

// 单日重新生成请求：days 里 exercise 带 id（已生成过的计划）
export const regenerateDayRequestSchema = z.object({
  inputs: planInputsSchema,
  days: z
    .array(
      llmDaySchema.extend({
        exercises: z.array(llmExerciseSchema.extend({ id: z.string() })),
      })
    )
    .length(7),
  dayIndex: z.number().int().min(0).max(6),
  note: z.string().max(100).optional(),
})

export type LLMExercise = z.infer<typeof llmExerciseSchema>
export type LLMDay = z.infer<typeof llmDaySchema>
export type LLMPlan = z.infer<typeof llmPlanSchema>

// === 3) API 返回给客户端的最终 shape（含服务端加的 exercise id）===
export type ApiExercise = {
  id: string
  name: string
  sets: number
  reps: string
  restSeconds: number
  notes?: string
}

export type ApiDay = {
  date: string
  focus: string
  restDay?: boolean
  exercises: ApiExercise[]
}

export type GenerateErrorResponse = {
  ok: false
  error:
    | "config"
    | "invalid_code"
    | "rate_limit"
    | "bad_input"
    | "too_long"
    | "llm_error"
    | "llm_timeout"
    | "llm_bad_json"
    | "zod"
  message: string
}

export type GenerateResponse =
  | { ok: true; days: ApiDay[] }
  | GenerateErrorResponse

export type RegenerateDayResponse =
  | { ok: true; day: ApiDay }
  | GenerateErrorResponse
