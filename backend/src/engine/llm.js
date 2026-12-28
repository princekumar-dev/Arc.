/**
 * Lightweight OpenAI-compatible LLM client (works with OpenRouter, OpenAI, etc.).
 */
export function isLlmConfigured() {
  return Boolean(process.env.LLM_API_KEY?.trim())
}

export async function callLlm({ system, prompt, maxTokens = 450, temperature = 0.4 }) {
  const apiKey = process.env.LLM_API_KEY?.trim()
  if (!apiKey) return null

  const baseUrl = (process.env.LLM_BASE_URL || 'https://openrouter.ai/api/v1').replace(/\/$/, '')
  const model = process.env.LLM_MODEL || 'openai/gpt-4o-mini'

  try {
    const resp = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'HTTP-Referer': process.env.FRONTEND_URL || 'http://localhost:5173',
        'X-Title': 'Arc Autonomous Background Agent',
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: prompt },
        ],
        max_tokens: maxTokens,
        temperature,
      }),
    })

    if (!resp.ok) {
      const errText = await resp.text().catch(() => '')
      console.error(`[llm] HTTP ${resp.status}: ${errText.slice(0, 200)}`)
      return null
    }

    const data = await resp.json()
    return data.choices?.[0]?.message?.content?.trim() || null
  } catch (err) {
    console.error('[llm] request failed:', err?.message || err)
    return null
  }
}
