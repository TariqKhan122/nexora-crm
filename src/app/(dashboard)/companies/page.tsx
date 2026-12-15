import { Building2 } from "lucide-react";
import { ModuleFoundationView } from "@/components/shared/module-foundation-view";

export default function CompaniesPage() {
  return (
    <ModuleFoundationView
      title="Companies"
      description="Maintain organization profiles, websites, industries, and linked contacts or deals."
      phaseLabel="Phase 03 Module"
      icon={Building2}
      emptyTitle="Company accounts activate in Phase 03"
      emptyDescription="Track customer organizations and view all associated contacts, leads, and deals from each company profile."
    />
  );
}
