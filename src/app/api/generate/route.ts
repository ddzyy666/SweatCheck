import { NextRequest, NextResponse } from "next/server"

import { newId } from "@/lib/ids"
import { callDeepSeek } from "@/lib/llm-client"
import { buildUserMessage, SYSTEM_PROMPT } from "@/lib/llm-prompt"
import { tryConsume } from "@/lib/rate-limit"
import {
  generateRequestSchema,
  llmPlanSchema,
  type GenerateResponse,
} from "@/lib/validation"

// 项目启用了 Cache Components，按 Next 16 文档不导出 runtime（默认即 Node.js 运行时）
export const maxDuration = 60

const MAX_INPUT_CHARS = 4000 // 粗略对应 ~1500 token，含 system prompt 后合计约 2500 token
const OVERALL_BUDGET_MS = 55_000 // 留 5s 缓冲

function json(payload: GenerateResponse, status: number): NextResponse {
  return NextResponse.json(payload, { status })
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  // 1. 配置
  const apiKey = process.env.DEEPSEEK_API_KEY
  const expectedInviteCode = process.env.INVITE_CODE
  if (!apiKey || !expectedInviteCode) {
    console.error({ scope: "generate", kind: "config" })
    return json({ ok: false, error: "config", message: "服务未配置" }, 500)
  }

  // 2. 邀请码
  const inviteCode = req.headers.get("x-invite-code")?.trim() || ""
  if (!inviteCode || inviteCode !== expectedInviteCode) {
    return json({ ok: false, error: "invalid_code", message: "邀请码无效" }, 401)
  }

  // 3. 限额
  const limit = tryConsume(inviteCode)
  if (!limit.ok) {
    return json(
      { ok: false, error: "rate_limit", message: "今日生成额度已用完，明天再来" },
      429
    )
  }

  // 4. 解析 body
  let bodyJson: unknown
  try {
    bodyJson = await req.json()
  } catch {
    return json({ ok: false, error: "bad_input", message: "请求体不是合法 JSON" }, 400)
  }
  const parsed = generateRequestSchema.safeParse(bodyJson)
  if (!parsed.success) {
    console.error({ scope: "generate", kind: "bad_input" })
    return json(
      { ok: false, error: "bad_input", message: "表单填写有误" },
      400
    )
  }
  const inputs = parsed.data.inputs

  // 5. token 预算（字符估算，只限制 user 消息部分）
  const userMsg = buildUserMessage(inputs)
  if (userMsg.length > MAX_INPUT_CHARS) {
    return json({ ok: false, error: "too_long", message: "输入内容过长" }, 400)
  }

  // 6. 调 LLM，最多 2 次
  const overallDeadline = Date.now() + OVERALL_BUDGET_MS
  // days[i].date 必须等于 inputs.startDate + i 天
  const expectedDates = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(`${inputs.startDate}T00:00:00Z`)
    d.setUTCDate(d.getUTCDate() + i)
    return d.toISOString().slice(0, 10)
  })

  for (let attempt = 1; attempt <= 2; attempt++) {
    const remainingMs = overallDeadline - Date.now()
    if (remainingMs <= 2000) {
      console.error({ scope: "generate", kind: "deadline_exhausted" })
      return json({ ok: false, error: "llm_timeout", message: "模型响应超时" }, 504)
    }
    const result = await callDeepSeek({
      apiKey,
      system: SYSTEM_PROMPT,
      user: userMsg,
      timeoutMs: remainingMs,
    })
    if (!result.ok) {
      if (result.errorKind === "timeout") {
        console.error({ scope: "generate", kind: "llm_timeout", attempt })
        return json({ ok: false, error: "llm_timeout", message: "模型响应超时" }, 504)
      }
      if (result.errorKind === "http") {
        console.error({
          scope: "generate",
          kind: "llm_http",
          httpStatus: result.httpStatus,
          attempt,
        })
      } else {
        console.error({ scope: "generate", kind: "llm_network", attempt })
      }
      return json({ ok: false, error: "llm_error", message: "模型服务暂时不可用" }, 502)
    }
    const rawText = result.rawText ?? ""
    // JSON.parse + zod
    let parsedJson: unknown
    try {
      parsedJson = JSON.parse(rawText)
    } catch {
      console.error({ scope: "generate", kind: "bad_json", attempt })
      if (attempt === 2) {
        return json(
          { ok: false, error: "llm_bad_json", message: "模型返回格式异常" },
          502
        )
      }
      continue
    }
    const zparse = llmPlanSchema.safeParse(parsedJson)
    if (!zparse.success) {
      console.error({
        scope: "generate",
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
    const actualDates = zparse.data.days.map((d) => d.date)
    if (expectedDates.some((e, i) => e !== actualDates[i])) {
      console.error({ scope: "generate", kind: "dates_mismatch", attempt })
      if (attempt === 2) {
        return json(
          { ok: false, error: "zod", message: "模型返回数据不合规" },
          502
        )
      }
      continue // 重试一次
    }
    // 归一化：exercises 是否为空是休息日的唯一真相，强制覆盖模型给的 restDay 标记
    const normalizedDays = zparse.data.days.map((d) => ({
      date: d.date,
      focus: d.focus,
      exercises: d.exercises,
      restDay: d.exercises.length === 0,
    }))
    // 训练日数量硬约束：以归一化后"有动作"的天数计
    const trainingDayCount = normalizedDays.filter(
      (d) => d.exercises.length > 0
    ).length
    if (trainingDayCount !== inputs.daysPerWeek) {
      if (attempt === 2) {
        console.error({ scope: "generate", kind: "days_count_mismatch", attempt })
        return json(
          { ok: false, error: "zod", message: "模型返回数据不合规" },
          502
        )
      }
      continue // 重试一次
    }
    // 成功：补 exercise id
    const days = normalizedDays.map((d) => ({
      date: d.date,
      focus: d.focus,
      restDay: d.restDay,
      exercises: d.exercises.map((e) => ({ id: newId(), ...e })),
    }))
    return json({ ok: true, days }, 200)
  }

  // 理论不可达
  return json({ ok: false, error: "llm_error", message: "模型服务暂时不可用" }, 500)
}
