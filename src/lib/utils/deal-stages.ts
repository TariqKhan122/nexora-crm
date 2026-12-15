export const DEAL_STAGE_OPTIONS = [
  { value: "NEW_OPPORTUNITY", label: "New Opportunity" },
  { value: "IN_DISCUSSION", label: "In Discussion" },
  { value: "PROPOSAL", label: "Proposal" },
  { value: "NEGOTIATION", label: "Negotiation" },
  { value: "WON", label: "Won" },
  { value: "LOST", label: "Lost" },
] as const;

export function getDealStageLabel(stage: string): string {
  return DEAL_STAGE_OPTIONS.find((option) => option.value === stage)?.label ?? stage;
}
