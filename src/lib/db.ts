import Dexie, { type EntityTable, type Table } from "dexie"

import type { CheckIn, Plan } from "./types"

export class SweatCheckDB extends Dexie {
  plans!: EntityTable<Plan, "id">
  // 复合主键：[planId, date, exerciseId]
  checkIns!: Table<CheckIn, [string, string, string]>

  constructor() {
    super("sweatcheck")
    this.version(1).stores({
      plans: "&id, status, createdAt, archivedAt",
      checkIns: "[planId+date+exerciseId], planId, date, [planId+date]",
    })
  }
}

export const db = new SweatCheckDB()
