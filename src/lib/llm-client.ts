// DeepSeek 兼容 OpenAI 风格的 chat completions
// 文档：https://api.deepseek.com/v1/chat/completions
// 用 fetch 而不是 openai SDK，避免再加依赖

export interface LLMResult {
  ok: boolean
  rawText?: string
  errorKind?: "timeout" | "http" | "network"
  httpStatus?: number // 仅当 errorKind === "http"
}

const DEEPSEEK_URL = "https://api.deepseek.com/v1/chat/completions"

interface DeepSeekResponse {
  choices?: Array<{ message?: { content?: string } }>
}

export async function callDeepSeek(args: {
  apiKey: string
  system: string
  user: string
  timeoutMs?: number
}): Promise<LLMResult> {
  const { apiKey, system, user, timeoutMs = 50_000 } = args
  const controller = new AbortController()
  const t = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(DEEPSEEK_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "deepseek-chat",
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        response_format: { type: "json_object" },
        temperature: 0.7,
        max_tokens: 4000,
      }),
      signal: controller.signal,
    })
    if (!res.ok) {
      // 不读取/记录上游响应正文
      return { ok: false, errorKind: "http", httpStatus: res.status }
    }
    const data = (await res.json()) as DeepSeekResponse
    const content = data?.choices?.[0]?.message?.content
    if (!content) {
      return { ok: false, errorKind: "http", httpStatus: res.status }
    }
    return { ok: true, rawText: content }
  } catch (e) {
    if ((e as Error).name === "AbortError") {
      return { ok: false, errorKind: "timeout" }
    }
    return { ok: false, errorKind: "network" }
  } finally {
    clearTimeout(t)
  }
}
