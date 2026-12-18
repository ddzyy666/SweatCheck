export type PlanStatus = "active" | "archived"
export type Goal = "hypertrophy" | "fat_loss" | "strength"
export type Experience = "novice" | "intermediate" | "advanced"
export type EquipmentAccess =
  | "free_weights"
  | "machines_only"
  | "home_dumbbells"
export type Gender = "male" | "female" | "other"

export interface PlanInputs {
  gender: Gender
  ageRange: string // 例 "18-25"、"26-35"、"36-45"、"46+"
  experience: Experience
  daysPerWeek: number // 1-7
  sessionMinutes: number // 30-120，步长 15
  goal: Goal
  focusMuscles: string[] // 例 ["chest","back","legs","shoulders","arms","core"]
  equipment: EquipmentAccess
  limitations: string // 自由文本，可为空
  startDate: string // YYYY-MM-DD
}

export interface Exercise {
  id: string // uuid，跨编辑保持稳定，供 CheckIn 外键引用
  name: string // 中文动作名，由模型生成
  sets: number
  reps: string // "8-12" 或 "10"，字符串以支持区间
  restSeconds: number
  notes?: string
}

export interface Day {
  date: string // YYYY-MM-DD
  focus: string // 例 "胸 + 三头" 或 "休息"
  exercises: Exercise[] // 休息日为空数组
  restDay?: boolean
}

export interface Plan {
  id: string
  status: PlanStatus
  createdAt: number // epoch ms
  archivedAt?: number
  inputs: PlanInputs
  days: Day[] // 恰好 7 项，按 inputs.startDate 起始连续 7 天
}

export interface CheckIn {
  planId: string
  date: string // YYYY-MM-DD，与 Day.date 对齐
  exerciseId: string // 指向 Exercise.id
  done: boolean
  actualWeight?: number // kg
  actualReps?: string // "8,8,7" 或 "10"
  note?: string
  completedAt?: number // done 从 false 变 true 时记录 epoch ms
}
