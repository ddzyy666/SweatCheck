import type { EquipmentAccess, Experience, Gender, Goal, PlanInputs } from "./types"

export interface LabelOption<T extends string = string> {
  value: T
  label: string
}

export const GENDER_OPTIONS: LabelOption<Gender>[] = [
  { value: "male", label: "男" },
  { value: "female", label: "女" },
  { value: "other", label: "其他" },
]

export const AGE_RANGE_OPTIONS: LabelOption[] = [
  { value: "18-25", label: "18-25 岁" },
  { value: "26-35", label: "26-35 岁" },
  { value: "36-45", label: "36-45 岁" },
  { value: "46+", label: "46 岁以上" },
]

export const EXPERIENCE_OPTIONS: LabelOption<Experience>[] = [
  { value: "novice", label: "新手（不到1年）" },
  { value: "intermediate", label: "进阶（1-3年）" },
  { value: "advanced", label: "资深（3年以上）" },
]

export const GOAL_OPTIONS: LabelOption<Goal>[] = [
  { value: "hypertrophy", label: "增肌" },
  { value: "fat_loss", label: "减脂" },
  { value: "strength", label: "增力量" },
]

export const EQUIPMENT_OPTIONS: LabelOption<EquipmentAccess>[] = [
  { value: "free_weights", label: "自由重量齐全" },
  { value: "machines_only", label: "固定器械为主" },
  { value: "home_dumbbells", label: "家用哑铃" },
]

export const FOCUS_MUSCLE_OPTIONS: LabelOption[] = [
  { value: "chest", label: "胸" },
  { value: "back", label: "背" },
  { value: "legs", label: "腿" },
  { value: "shoulders", label: "肩" },
  { value: "arms", label: "手臂" },
  { value: "core", label: "核心" },
  { value: "glutes", label: "臀" },
]

export const DAYS_PER_WEEK_OPTIONS = [1, 2, 3, 4, 5, 6, 7]

export const SESSION_MINUTES_OPTIONS = [30, 45, 60, 75, 90, 105, 120]

function toLabelMap(options: LabelOption[]): Record<string, string> {
  return Object.fromEntries(options.map((o) => [o.value, o.label]))
}

export const GENDER_LABELS = toLabelMap(GENDER_OPTIONS)
export const AGE_RANGE_LABELS = toLabelMap(AGE_RANGE_OPTIONS)
export const EXPERIENCE_LABELS = toLabelMap(EXPERIENCE_OPTIONS)
export const GOAL_LABELS = toLabelMap(GOAL_OPTIONS)
export const EQUIPMENT_LABELS = toLabelMap(EQUIPMENT_OPTIONS)
export const FOCUS_MUSCLE_LABELS = toLabelMap(FOCUS_MUSCLE_OPTIONS)

export function summarizeInputs(inputs: PlanInputs): string {
  const goal = GOAL_LABELS[inputs.goal] ?? inputs.goal
  const focus = inputs.focusMuscles
    .map((m) => FOCUS_MUSCLE_LABELS[m] ?? m)
    .join("/")
  return `${goal} · 每周${inputs.daysPerWeek}练 · 单次${inputs.sessionMinutes}分钟 · 重点:${focus}`
}
