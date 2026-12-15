import { NextRequest } from "next/server";
import { assertSameOrigin } from "@/lib/auth/csrf";
import { requireRequestUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/response";
import { enforceAiRateLimit } from "@/lib/ai/request-guard";
import { aiEmailDraftRequestSchema, aiLeadIdSchema } from "@/lib/validations/ai";
import { aiService } from "@/services/ai.service";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const actor = await requireRequestUser(request);
    enforceAiRateLimit(actor.id);
    const { id: rawId } = await params;
    const id = aiLeadIdSchema.parse(rawId);
    const input = aiEmailDraftRequestSchema.parse(await request.json());
    return jsonOk({ draft: await aiService.generateLeadEmailDraft(actor, id, input.type, input.instructions) });
  } catch (error) {
    return jsonError(error);
  }
}
