import { Contact2 } from "lucide-react";
import { ModuleFoundationView } from "@/components/shared/module-foundation-view";

export default function ContactsPage() {
  return (
    <ModuleFoundationView
      title="Contacts"
      description="Manage customer decision-makers linked to companies, leads, and active deals."
      phaseLabel="Phase 03 Module"
      icon={Contact2}
      emptyTitle="Contact directory activates in Phase 03"
      emptyDescription="Create, edit, search, and link contacts to companies, leads, and opportunities with full relational integrity."
    />
  );
}
