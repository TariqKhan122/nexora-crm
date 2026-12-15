import { z } from "zod";

export const aiLeadIdSchema = z.string().trim().min(1).max(64);

export const aiSummaryRequestSchema = z.object({}).strict();

export const aiEmailDraftRequestSchema = z.object({
  type: z.enum(["INTRODUCTION", "FOLLOW_UP", "MEETING_REQUEST", "PROPOSAL_FOLLOW_UP"]),
  instructions: z.string().trim().max(1000).optional().transform((value) => value?.replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, 1000)),
}).strict();

export const aiLeadSummarySchema = z.object({
  facts: z.array(z.string().trim().min(1).max(400)).max(8),
  opportunities: z.array(z.string().trim().min(1).max(400)).max(5),
  missingInformation: z.array(z.string().trim().min(1).max(300)).max(5),
  suggestedNextActions: z.array(z.string().trim().min(1).max(300)).max(5),
});

export const aiEmailDraftSchema = z.object({
  subject: z.string().trim().min(1).max(180),
  body: z.string().trim().min(1).max(5000),
});

export type AiEmailDraftType = z.infer<typeof aiEmailDraftRequestSchema>["type"];
