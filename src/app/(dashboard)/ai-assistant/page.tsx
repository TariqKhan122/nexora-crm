import { Sparkles } from "lucide-react";
import { ModuleFoundationView } from "@/components/shared/module-foundation-view";

export default function AiAssistantPage() {
  return (
    <ModuleFoundationView
      title="AI Sales Copilot"
      description="Gemini-powered lead summaries, personalized sales email drafts, and advisory lead scoring."
      phaseLabel="Phase 07 Module"
      icon={Sparkles}
      emptyTitle="Gemini AI Copilot activates in Phase 07"
      emptyDescription="Powered server-side by the @google/genai SDK with strict authorization scoping, factual grounding, and zero unconfirmed CRM mutations."
    />
  );
}
