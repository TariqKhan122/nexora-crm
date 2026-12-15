import { CheckSquare } from "lucide-react";
import { ModuleFoundationView } from "@/components/shared/module-foundation-view";

export default function TasksPage() {
  return (
    <ModuleFoundationView
      title="Follow-up Tasks"
      description="Schedule, complete, and monitor upcoming and overdue sales follow-ups."
      phaseLabel="Phase 05 Module"
      icon={CheckSquare}
      emptyTitle="Task execution activates in Phase 05"
      emptyDescription="Track Pending, Completed, and Cancelled follow-ups linked to leads, contacts, and deals—including automated qualification tasks."
    />
  );
}
