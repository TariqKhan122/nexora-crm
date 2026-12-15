import { beforeEach, describe, expect, it, vi } from "vitest";

const { sdk } = vi.hoisted(() => ({
  sdk: { client: { interactions: { create: vi.fn() } }, options: [] as unknown[] },
}));
vi.mock("@google/genai", () => ({ GoogleGenAI: class {
  constructor(options: unknown) { sdk.options.push(options); return sdk.client as unknown as this; }
} }));

import { GeminiMalformedResponseError, GeminiNotConfiguredError, GeminiTimeoutError, generateGeminiJson, getGeminiConfig } from "@/lib/ai/gemini-provider";

describe("Gemini provider configuration and failures", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.GEMINI_API_KEY = "test-only-gemini-key";
    process.env.GEMINI_MODEL = "test-model";
    process.env.GEMINI_TIMEOUT_MS = "15000";
  });

  it("requires a server API key without constructing a provider client", async () => {
    delete process.env.GEMINI_API_KEY;
    expect(() => getGeminiConfig()).toThrow(GeminiNotConfiguredError);
    await expect(generateGeminiJson("system", "input", {})).rejects.toBeInstanceOf(GeminiNotConfiguredError);
    expect(sdk.client.interactions.create).not.toHaveBeenCalled();
  });

  it("uses configured model and bounded timeout and disables provider-side storage", async () => {
    sdk.client.interactions.create.mockResolvedValue({ output_text: "{\"ok\":true}" });
    const result = await generateGeminiJson("guardrail", "CRM JSON", { type: "object" });
    expect(result).toBe("{\"ok\":true}");
    expect(sdk.options).toEqual([{ apiKey: "test-only-gemini-key", httpOptions: { timeout: 15000, retryOptions: { attempts: 1 } } }]);
    expect(sdk.client.interactions.create).toHaveBeenCalledWith(expect.objectContaining({ model: "test-model", system_instruction: "guardrail", input: "CRM JSON", store: false }));
  });

  it("maps provider rate limits and request timeouts to safe application errors", async () => {
    sdk.client.interactions.create.mockRejectedValueOnce({ status: 429, message: "secret provider detail" });
    await expect(generateGeminiJson("s", "i", {})).rejects.toMatchObject({ statusCode: 429, code: "RATE_LIMITED" });
    const timeout = new Error("private timeout details");
    timeout.name = "RequestTimeoutError";
    sdk.client.interactions.create.mockRejectedValueOnce(timeout);
    await expect(generateGeminiJson("s", "i", {})).rejects.toBeInstanceOf(GeminiTimeoutError);
  });

  it("rejects empty provider output", async () => {
    sdk.client.interactions.create.mockResolvedValue({ output_text: " " });
    await expect(generateGeminiJson("s", "i", {})).rejects.toBeInstanceOf(GeminiMalformedResponseError);
  });
});
