import { Badge, type BadgeProps } from "@/components/ui/badge";

const LEAD_STATUS_MAP: Record<
  string,
  { label: string; variant: BadgeProps["variant"] }
> = {
  NEW: { label: "New", variant: "info" },
  CONTACTED: { label: "Contacted", variant: "indigo" },
  QUALIFIED: { label: "Qualified", variant: "warning" },
  CONVERTED: { label: "Converted", variant: "success" },
  LOST: { label: "Lost", variant: "danger" },
};

const PRIORITY_MAP: Record<
  string,
  { label: string; variant: BadgeProps["variant"] }
> = {
  LOW: { label: "Low", variant: "default" },
  MEDIUM: { label: "Medium", variant: "warning" },
  HIGH: { label: "High", variant: "danger" },
};

const DEAL_STAGE_MAP: Record<
  string,
  { label: string; variant: BadgeProps["variant"] }
> = {
  NEW_OPPORTUNITY: { label: "New Opportunity", variant: "info" },
  IN_DISCUSSION: { label: "In Discussion", variant: "indigo" },
  PROPOSAL: { label: "Proposal", variant: "warning" },
  NEGOTIATION: { label: "Negotiation", variant: "indigo" },
  WON: { label: "Won", variant: "success" },
  LOST: { label: "Lost", variant: "danger" },
};

const TASK_STATUS_MAP: Record<
  string,
  { label: string; variant: BadgeProps["variant"] }
> = {
  PENDING: { label: "Pending", variant: "warning" },
  COMPLETED: { label: "Completed", variant: "success" },
  CANCELLED: { label: "Cancelled", variant: "default" },
};

function renderBadge(
  value: string,
  map: Record<string, { label: string; variant: BadgeProps["variant"] }>
) {
  const entry = map[value] ?? { label: value, variant: "outline" as const };
  return <Badge variant={entry.variant}>{entry.label}</Badge>;
}

export function LeadStatusBadge({ status }: { status: string }) {
  return renderBadge(status, LEAD_STATUS_MAP);
}

export function PriorityBadge({ priority }: { priority: string }) {
  return renderBadge(priority, PRIORITY_MAP);
}

export function DealStageBadge({ stage }: { stage: string }) {
  return renderBadge(stage, DEAL_STAGE_MAP);
}

export function TaskStatusBadge({ status }: { status: string }) {
  return renderBadge(status, TASK_STATUS_MAP);
}
