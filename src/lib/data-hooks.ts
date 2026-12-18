"use client"

import { useLiveQuery } from "dexie-react-hooks"

import { db } from "./db"
import { newId } from "./ids"
import type { CheckIn, Day, Plan, PlanInputs } from "./types"

export function useActivePlan(): Plan | undefined {
  return useLiveQuery(
    () => db.plans.where("status").equals("active").first(),
    []
  )
}

export function useArchivedPlans(): Plan[] {
  return (
    useLiveQuery(async () => {
      const arr = await db.plans.where("status").equals("archived").toArray()
      return arr.sort((a, b) => (b.archivedAt ?? 0) - (a.archivedAt ?? 0))
    }, []) ?? []
  )
}

// 返回 Map<exerciseId, CheckIn>，便于页面按 exerciseId 查
export function useDayCheckIns(
  planId: string | undefined,
  date: string | undefined
): Map<string, CheckIn> {
  const snapshot = useLiveQuery(
    async () => {
      if (!planId || !date) {
        return { planId, date, map: new Map<string, CheckIn>() }
      }
      const rows = await db.checkIns
        .where("[planId+date]")
        .equals([planId, date])
        .toArray()
      return {
        planId,
        date,
        map: new Map(rows.map((r) => [r.exerciseId, r])),
      }
    },
    [planId, date]
  )

  // 参数变化但 snapshot 还是旧值时，不返回脏数据
  if (!snapshot || snapshot.planId !== planId || snapshot.date !== date) {
    return new Map<string, CheckIn>()
  }
  return snapshot.map
}

// 归档旧的活跃计划 + 插入新计划，事务保证原子
export async function savePlan(input: {
  inputs: PlanInputs
  days: Day[]
}): Promise<string> {
  const now = Date.now()
  const newPlan: Plan = {
    id: newId(),
    status: "active",
    createdAt: now,
    inputs: input.inputs,
    days: input.days,
  }
  await db.transaction("rw", db.plans, async () => {
    const existing = await db.plans.where("status").equals("active").first()
    if (existing) {
      await db.plans.update(existing.id, { status: "archived", archivedAt: now })
    }
    await db.plans.add(newPlan)
  })
  return newPlan.id
}

// 用户主动归档当前活跃计划，不创建新计划
export async function archiveActivePlan(): Promise<void> {
  const existing = await db.plans.where("status").equals("active").first()
  if (!existing) return
  await db.plans.update(existing.id, {
    status: "archived",
    archivedAt: Date.now(),
  })
}

// 替换 plan.days 中 date 对应的那一天
export async function updatePlanDay(
  planId: string,
  date: string,
  newDay: Day
): Promise<void> {
  await db.transaction("rw", db.plans, async () => {
    const plan = await db.plans.get(planId)
    if (!plan) throw new Error(`Plan ${planId} not found`)
    const idx = plan.days.findIndex((d) => d.date === date)
    if (idx < 0) throw new Error(`Day ${date} not in plan ${planId}`)
    const next = [...plan.days]
    next[idx] = newDay
    await db.plans.update(planId, { days: next })
  })
}

export async function upsertCheckIn(ci: CheckIn): Promise<void> {
  // 复合主键相同即覆盖
  await db.checkIns.put(ci)
}

// 切换 done 状态，自动维护 completedAt
export async function toggleCheckInDone(
  planId: string,
  date: string,
  exerciseId: string
): Promise<void> {
  await db.transaction("rw", db.checkIns, async () => {
    const current = await db.checkIns.get([planId, date, exerciseId])
    if (!current) {
      await db.checkIns.put({
        planId,
        date,
        exerciseId,
        done: true,
        completedAt: Date.now(),
      })
      return
    }
    const nextDone = !current.done
    await db.checkIns.put({
      ...current,
      done: nextDone,
      completedAt: nextDone ? Date.now() : undefined,
    })
  })
}
