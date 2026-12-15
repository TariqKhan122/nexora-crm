import { Settings } from "lucide-react";
import { ModuleFoundationView } from "@/components/shared/module-foundation-view";

export default function SettingsPage() {
  return (
    <ModuleFoundationView
      title="Workspace Settings"
      description="Manage sales representative accounts, activation status, and role-based access."
      phaseLabel="Phase 02 Module"
      icon={Settings}
      emptyTitle="User & role administration activates in Phase 02"
      emptyDescription="Administrators can create sales representative seats, toggle active status, and review workspace configuration here."
    />
  );
}
