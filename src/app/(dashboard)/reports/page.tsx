import { BarChart3 } from "lucide-react";
import { ModuleFoundationView } from "@/components/shared/module-foundation-view";

export default function ReportsPage() {
  return (
    <ModuleFoundationView
      title="Sales Reports"
      description="Analyze pipeline conversion, won vs. lost outcomes, and representative performance."
      phaseLabel="Phase 06 Module"
      icon={BarChart3}
      emptyTitle="Sales reporting activates in Phase 06"
      emptyDescription="Interactive Recharts visualizations and date-filtered performance breakdowns will pull directly from persisted database records."
    />
  );
}
