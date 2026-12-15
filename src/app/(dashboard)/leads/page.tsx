import { Users } from "lucide-react";
import { ModuleFoundationView } from "@/components/shared/module-foundation-view";

export default function LeadsPage() {
  return (
    <ModuleFoundationView
      title="Leads"
      description="Capture, qualify, assign, and track inbound and outbound sales leads."
      phaseLabel="Phase 03 Module"
      icon={Users}
      emptyTitle="Lead management activates in Phase 03"
      emptyDescription="Server-paginated leads table, search/filtering, owner assignment, and 360-degree lead detail views will connect to PostgreSQL here."
    />
  );
}
