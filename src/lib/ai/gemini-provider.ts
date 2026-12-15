import { GoogleGenAI, type TextResponseFormat } from "@google/genai";
import { AppError, RateLimitError } from "@/lib/api/errors";

export class GeminiNotConfiguredError extends AppError {
  constructor() {
    super("AI drafting is not configured. Set GEMINI_API_KEY on the server.", 503, "AI_NOT_CONFIGURED");
  }
}

export class GeminiMalformedResponseError extends AppError {
  constructor() {
    super("The AI provider returned an invalid response. Please try again.", 502, "AI_INVALID_RESPONSE");
  }
}

export class GeminiTimeoutError extends AppError {
  constructor() {
    super("The AI provider took too long to respond. Please try again.", 504, "AI_TIMEOUT");
  }
}

function getTimeoutMs(): number {
  const configured = Number(process.env.GEMINI_TIMEOUT_MS ?? 15_000);
  return Number.isFinite(configured) ? Math.min(60_000, Math.max(1_000, configured)) : 15_000;
}

export function getGeminiConfig() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new GeminiNotConfiguredError();
  return {
    apiKey,
    model: process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite",
    timeoutMs: getTimeoutMs(),
  };
}

function asRecord(error: unknown): Record<string, unknown> {
  return typeof error === "object" && error !== null ? error as Record<string, unknown> : {};
}

export function mapGeminiProviderError(error: unknown): AppError {
  const record = asRecord(error);
  const status = Number(record.status ?? record.statusCode);
  const name = String(record.name ?? "");
  const code = String(record.code ?? "");
  const cause = asRecord(record.cause);
  if (status === 429) return new RateLimitError("The AI provider is busy. Please try again shortly.", 60);
  if (status === 408 || name.toLowerCase().includes("timeout") || name === "AbortError" || code === "ETIMEDOUT" || String(cause.code ?? "") === "ETIMEDOUT") {
    return new GeminiTimeoutError();
  }
  return new AppError("The AI provider is temporarily unavailable. Please try again.", 502, "AI_PROVIDER_ERROR");
}

export async function generateGeminiJson(
  systemInstruction: string,
  input: string,
  schema: TextResponseFormat["schema"],
): Promise<string> {
  const config = getGeminiConfig();
  try {
    const ai = new GoogleGenAI({
      apiKey: config.apiKey,
      httpOptions: { timeout: config.timeoutMs, retryOptions: { attempts: 1 } },
    });
    const interaction = await ai.interactions.create({
      model: config.model,
      system_instruction: systemInstruction,
      input,
      response_format: { type: "text", mime_type: "application/json", schema },
      generation_config: { temperature: 0.25, max_output_tokens: 1000 },
      store: false,
    });
    if (typeof interaction.output_text !== "string" || interaction.output_text.trim().length === 0) {
      throw new GeminiMalformedResponseError();
    }
    return interaction.output_text;
  } catch (error) {
    if (error instanceof GeminiNotConfiguredError || error instanceof GeminiMalformedResponseError || error instanceof AppError) throw error;
    throw mapGeminiProviderError(error);
  }
}
