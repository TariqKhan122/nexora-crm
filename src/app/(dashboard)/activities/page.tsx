import { Activity } from "lucide-react";
import { ModuleFoundationView } from "@/components/shared/module-foundation-view";

export default function ActivitiesPage() {
  return (
    <ModuleFoundationView
      title="Activity Log"
      description="Review chronological customer notes, calls, meetings, and sales updates."
      phaseLabel="Phase 05 Module"
      icon={Activity}
      emptyTitle="Activity timeline activates in Phase 05"
      emptyDescription="Every interaction note and status update is logged with timestamps and actor context across leads and deals."
    />
  );
}
