function getEnv(key: string, fallback = ""): string {
  return process.env[key] || fallback;
}

export function isAiEnabled(): boolean {
  const key = getEnv("AI_API_KEY");
  const url = getEnv("AI_BASE_URL");
  const model = getEnv("AI_MODEL");
  const enabled = getEnv("AI_ENABLED") === "true";
  return enabled && !!key && !!url && !!model;
}

export function getModelName(): string {
  return getEnv("AI_MODEL");
}

export async function callAi(systemPrompt: string, userPrompt: string): Promise<string> {
  if (!isAiEnabled()) {
    throw new Error("AI not configured");
  }

  const apiKey = getEnv("AI_API_KEY");
  const baseUrl = getEnv("AI_BASE_URL");
  const model = getEnv("AI_MODEL");
  const timeoutMs = parseInt(getEnv("AI_TIMEOUT_MS", "30000"), 10);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
        "Connection": "close",
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.3,
        top_p: 0.9,
        max_tokens: 3000,
        stream: false,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errorBody = await response.text().catch(() => "");
      throw new Error(`AI API returned ${response.status}: ${errorBody.substring(0, 200)}`);
    }

    const rawText = await response.text();
    
    let data: unknown;
    try {
      data = JSON.parse(rawText);
    } catch {
      throw new Error("AI response is not valid JSON");
    }
    
    const content = (data as Record<string, unknown>)?.choices?.[0]?.message?.content as string | undefined;
    if (!content) {
      throw new Error("AI response content is empty");
    }

    return content;
  } finally {
    clearTimeout(timeoutId);
  }
}
