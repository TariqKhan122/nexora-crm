import { describe, expect, it } from "vitest";
import { aiEmailDraftRequestSchema, aiEmailDraftSchema, aiLeadIdSchema, aiSummaryRequestSchema } from "@/lib/validations/ai";

describe("AI endpoint validation", () => {
  it("limits lead ids and accepts only an empty summary body", () => {
    expect(aiLeadIdSchema.safeParse("lead_1").success).toBe(true);
    expect(aiLeadIdSchema.safeParse("x".repeat(65)).success).toBe(false);
    expect(aiSummaryRequestSchema.safeParse({}).success).toBe(true);
    expect(aiSummaryRequestSchema.safeParse({ notes: "client supplied facts" }).success).toBe(false);
  });

  it("validates email type and trims, bounds, and removes control characters from instructions", () => {
    expect(aiEmailDraftRequestSchema.safeParse({ type: "UNKNOWN" }).success).toBe(false);
    expect(aiEmailDraftRequestSchema.safeParse({ type: "FOLLOW_UP", instructions: "brief\npolite" }).data).toEqual({ type: "FOLLOW_UP", instructions: "brief polite" });
    expect(aiEmailDraftRequestSchema.safeParse({ type: "FOLLOW_UP", instructions: "x".repeat(1001) }).success).toBe(false);
  });

  it("validates and bounds structured output before returning it to the client", () => {
    expect(aiEmailDraftSchema.safeParse({ subject: "Hello", body: "A short draft" }).success).toBe(true);
    expect(aiEmailDraftSchema.safeParse({ subject: "", body: "" }).success).toBe(false);
    expect(aiEmailDraftSchema.safeParse({ subject: "Hello", body: "x".repeat(5001) }).success).toBe(false);
  });
});
