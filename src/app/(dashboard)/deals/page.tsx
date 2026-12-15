import { Briefcase } from "lucide-react";
import { ModuleFoundationView } from "@/components/shared/module-foundation-view";

export default function DealsPage() {
  return (
    <ModuleFoundationView
      title="Deals & Pipeline"
      description="Progress sales opportunities from New Opportunity through Proposal, Negotiation, and Won/Lost."
      phaseLabel="Phase 04 Module"
      icon={Briefcase}
      emptyTitle="Sales pipeline activates in Phase 04"
      emptyDescription="Manage opportunities in both a paginated table view and an interactive Kanban board with persisted stage-change audit history."
    />
  );
}
