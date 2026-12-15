import Link from "next/link";
import { LucideIcon, ArrowRight } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface ModuleFoundationViewProps {
  title: string;
  description: string;
  phaseLabel: string;
  icon: LucideIcon;
  emptyTitle: string;
  emptyDescription: string;
}

export function ModuleFoundationView({
  title,
  description,
  phaseLabel,
  icon,
  emptyTitle,
  emptyDescription,
}: ModuleFoundationViewProps) {
  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={description}
        badge={<Badge variant="indigo">{phaseLabel}</Badge>}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard">
              Back to Dashboard
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        }
      />

      <EmptyState
        icon={icon}
        title={emptyTitle}
        description={emptyDescription}
      />
    </div>
  );
}
