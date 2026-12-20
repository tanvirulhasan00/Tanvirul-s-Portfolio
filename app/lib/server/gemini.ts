const GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models";

export interface GeminiGenerateOptions {
  systemInstruction: string;
  prompt: string;
  models: string[];
  maxOutputTokens: number;
  temperature?: number;
  responseMimeType?: "application/json" | "text/plain";
  responseSchema?: Record<string, unknown>;
  timeoutMs?: number;
}

export interface GeminiGenerateResult {
  text: string;
  model: string;
  durationMs: number;
  usage?: {
    inputTokens: number;
    outputTokens: number;
  };
}

export function getGeminiApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key.includes("your-google-gemini-api-key")) return null;
  return key;
}

export async function generateWithGemini(
  options: GeminiGenerateOptions
): Promise<GeminiGenerateResult> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured on the server.");
  }

  const timeoutMs = options.timeoutMs ?? 45_000;
  let lastError: Error | null = null;

  for (const model of options.models) {
    const start = performance.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const generationConfig: Record<string, unknown> = {
        maxOutputTokens: options.maxOutputTokens,
        temperature: options.temperature ?? 0.6,
      };
      if (options.responseMimeType) {
        generationConfig.responseMimeType = options.responseMimeType;
      }
      if (options.responseSchema) {
        generationConfig.responseSchema = options.responseSchema;
      }

      const res = await fetch(
        `${GEMINI_BASE_URL}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: options.systemInstruction }],
            },
            contents: [
              {
                role: "user",
                parts: [{ text: options.prompt }],
              },
            ],
            generationConfig,
          }),
        }
      );

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        const msg = data?.error?.message || `Gemini API returned HTTP ${res.status}`;
        // Retry with fallback model on transient or unavailable-model errors
        if (res.status === 404 || res.status === 429 || res.status >= 500) {
          lastError = new Error(msg);
          continue;
        }
        throw new Error(msg);
      }

      const parts = data?.candidates?.[0]?.content?.parts || [];
      const text = parts
        .filter((p: { text?: string; thought?: boolean }) => typeof p.text === "string" && !p.thought)
        .map((p: { text: string }) => p.text)
        .join("")
        .trim();

      if (!text) {
        lastError = new Error(`Model ${model} returned an empty response.`);
        continue;
      }

      const usageMeta = data?.usageMetadata;
      return {
        text,
        model,
        durationMs: Math.round(performance.now() - start),
        usage: usageMeta
          ? {
              inputTokens: usageMeta.promptTokenCount ?? 0,
              outputTokens: usageMeta.candidatesTokenCount ?? 0,
            }
          : undefined,
      };
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        lastError = new Error(`AI request timed out on ${model}.`);
        continue;
      }
      lastError = err instanceof Error ? err : new Error(String(err));
      // Don't retry auth errors
      if (/API key|permission|invalid argument/i.test(lastError.message)) {
        throw lastError;
      }
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError || new Error("AI generation failed across all configured Gemini models.");
}
