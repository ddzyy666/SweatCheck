import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"

import { newId } from "@/lib/ids"
import { callDeepSeek } from "@/lib/llm-client"
import {
  buildRegenerateDayUserMessage,
  REGEN_DAY_SYSTEM_PROMPT,
} from "@/lib/llm-prompt"
import { tryConsume } from "@/lib/rate-limit"
import {
  llmDaySchema,
  regenerateDayRequestSchema,
  type RegenerateDayResponse,
} from "@/lib/validation"

// 项目启用了 Cache Components，按 Next 16 文档不导出 runtime（默认即 Node.js 运行时）
export const maxDuration = 60

const OVERALL_BUDGET_MS = 55_000 // 留 5s 缓冲

const regenDayResponseSchema = z.object({
  day: llmDaySchema,
})

function json(payload: RegenerateDayResponse, status: number): NextResponse {
  return NextResponse.json(payload, { status })
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  // 1. 配置
  const apiKey = process.env.DEEPSEEK_API_KEY
  const expectedInviteCode = process.env.INVITE_CODE
  if (!apiKey || !expectedInviteCode) {
    console.error({ scope: "regenerate_day", kind: "config" })
    return json({ ok: false, error: "config", message: "服务未配置" }, 500)
  }

  // 2. 邀请码
  const inviteCode = req.headers.get("x-invite-code")?.trim() || ""
  if (!inviteCode || inviteCode !== expectedInviteCode) {
    return json({ ok: false, error: "invalid_code", message: "邀请码无效" }, 401)
  }

  // 3. 限额（与 /api/generate 共用同一 inviteCode 的每日 20 次桶）
  const limit = tryConsume(inviteCode)
  if (!limit.ok) {
    return json(
      { ok: false, error: "rate_limit", message: "今日生成额度已用完，明天再来" },
      429
    )
  }

  // 4. 解析 body 并校验
  let bodyJson: unknown
  try {
    bodyJson = await req.json()
  } catch {
    return json({ ok: false, error: "bad_input", message: "请求体不是合法 JSON" }, 400)
  }
  const parsed = regenerateDayRequestSchema.safeParse(bodyJson)
  if (!parsed.success) {
    console.error({ scope: "regenerate_day", kind: "bad_input" })
    return json(
      { ok: false, error: "bad_input", message: "请求参数不合法" },
      400
    )
  }
  const { inputs, days, dayIndex, note } = parsed.data
  const targetDate = days[dayIndex].date

  // 只允许重新生成原本就是训练日的那天，防止把休息日变成训练日破坏 daysPerWeek
  if (days[dayIndex].exercises.length === 0) {
    console.error({ scope: "regenerate_day", kind: "target_not_training" })
    return json(
      { ok: false, error: "bad_input", message: "只能重新生成训练日" },
      400
    )
  }

  // 5. 调 LLM，最多 2 次，共享总时限
  const userMsg = buildRegenerateDayUserMessage({ inputs, days, dayIndex, note })
  const overallDeadline = Date.now() + OVERALL_BUDGET_MS

  for (let attempt = 1; attempt <= 2; attempt++) {
    const remainingMs = overallDeadline - Date.now()
    if (remainingMs <= 2000) {
      console.error({ scope: "regenerate_day", kind: "deadline_exhausted" })
      return json({ ok: false, error: "llm_timeout", message: "模型响应超时" }, 504)
    }
    const result = await callDeepSeek({
      apiKey,
      system: REGEN_DAY_SYSTEM_PROMPT,
      user: userMsg,
      timeoutMs: remainingMs,
    })
    if (!result.ok) {
      if (result.errorKind === "timeout") {
        console.error({ scope: "regenerate_day", kind: "llm_timeout", attempt })
        return json({ ok: false, error: "llm_timeout", message: "模型响应超时" }, 504)
      }
      if (result.errorKind === "http") {
        console.error({
          scope: "regenerate_day",
          kind: "llm_http",
          httpStatus: result.httpStatus,
          attempt,
        })
      } else {
        console.error({ scope: "regenerate_day", kind: "llm_network", attempt })
      }
      return json({ ok: false, error: "llm_error", message: "模型服务暂时不可用" }, 502)
    }
    const rawText = result.rawText ?? ""
    let parsedJson: unknown
    try {
      parsedJson = JSON.parse(rawText)
    } catch {
      console.error({ scope: "regenerate_day", kind: "bad_json", attempt })
      if (attempt === 2) {
        return json(
          { ok: false, error: "llm_bad_json", message: "模型返回格式异常" },
          502
        )
      }
      continue
    }
    const zparse = regenDayResponseSchema.safeParse(parsedJson)
    if (!zparse.success) {
      console.error({
        scope: "regenerate_day",
        kind: "zod",
        attempt,
        zodIssueCount: zparse.error.issues.length,
      })
      if (attempt === 2) {
        return json(
          { ok: false, error: "zod", message: "模型返回数据不合规" },
          502
        )
      }
      continue
    }
    const day = zparse.data.day
    if (day.date !== targetDate) {
      console.error({ scope: "regenerate_day", kind: "date_mismatch", attempt })
      if (attempt === 2) {
        return json(
          { ok: false, error: "zod", message: "模型返回数据不合规" },
          502
        )
      }
      continue
    }
    if (day.exercises.length === 0) {
      console.error({ scope: "regenerate_day", kind: "empty_exercises", attempt })
      if (attempt === 2) {
        return json(
          { ok: false, error: "zod", message: "模型返回数据不合规" },
          502
        )
      }
      continue
    }
    // 成功：归一化为训练日并补新 UUID id
    const normalized = {
      date: day.date,
      focus: day.focus,
      restDay: false,
      exercises: day.exercises.map((e) => ({ id: newId(), ...e })),
    }
    return json({ ok: true, day: normalized }, 200)
  }

  // 理论不可达
  return json({ ok: false, error: "llm_error", message: "模型服务暂时不可用" }, 500)
}
