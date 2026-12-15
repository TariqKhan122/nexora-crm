import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";

export function AccessDeniedState({
  backHref,
  backLabel,
  message = "You do not have permission to view this record.",
}: {
  backHref: string;
  backLabel: string;
  message?: string;
}) {
  return (
    <EmptyState
      icon={ShieldAlert}
      title="Access Restricted"
      description={message}
      action={
        <Button asChild size="sm" variant="outline">
          <Link href={backHref}>{backLabel}</Link>
        </Button>
      }
    />
  );
}
