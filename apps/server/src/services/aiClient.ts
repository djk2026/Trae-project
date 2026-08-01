import type { AiProviderConfig } from "@fund-explainer/shared";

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

export function isAiConfigValid(config?: AiProviderConfig): boolean {
  if (!config) return false;
  return config.enabled && !!config.apiKey && !!config.baseUrl && !!config.model;
}

export async function callAi(systemPrompt: string, userPrompt: string, maxTokens?: number): Promise<string> {
  if (!isAiEnabled()) {
    throw new Error("AI not configured");
  }

  const apiKey = getEnv("AI_API_KEY");
  const baseUrl = getEnv("AI_BASE_URL");
  const model = getEnv("AI_MODEL");
  const timeoutMs = parseInt(getEnv("AI_TIMEOUT_MS", "30000"), 10);

  return executeAiCall(apiKey, baseUrl, model, systemPrompt, userPrompt, timeoutMs, maxTokens);
}

export async function callAiWithConfig(
  config: AiProviderConfig,
  systemPrompt: string,
  userPrompt: string,
  maxTokens?: number,
): Promise<string> {
  if (!isAiConfigValid(config)) {
    throw new Error("AI not configured");
  }

  const timeoutMs = parseInt(getEnv("AI_TIMEOUT_MS", "30000"), 10);
  return executeAiCall(config.apiKey, config.baseUrl, config.model, systemPrompt, userPrompt, timeoutMs, maxTokens);
}

async function executeAiCall(
  apiKey: string,
  baseUrl: string,
  model: string,
  systemPrompt: string,
  userPrompt: string,
  timeoutMs: number,
  maxTokens?: number,
): Promise<string> {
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
        max_tokens: maxTokens || 3000,
        stream: false,
        thinking: { type: "disabled" },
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
    
    const parsed = data as { 
      choices?: Array<{ 
        message?: { 
          content?: string;
          reasoning_content?: string;
        } 
      }> 
    };
    const message = parsed?.choices?.[0]?.message;
    let content = message?.content;
    
    // DeepSeek reasoning 模型可能把实际回复放在 reasoning_content 里，content 为空
    if (!content && message?.reasoning_content) {
      console.log("[AiClient] content is empty, falling back to reasoning_content");
      content = message.reasoning_content;
    }
    
    if (!content) {
      console.warn("[AiClient] Raw response (first 500):", rawText.substring(0, 500));
      throw new Error("AI response content is empty");
    }

    return content;
  } finally {
    clearTimeout(timeoutId);
  }
}
