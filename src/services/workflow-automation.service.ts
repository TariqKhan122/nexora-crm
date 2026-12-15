import type { Prisma } from "@prisma/client";
import { ValidationError } from "@/lib/api/errors";

const QUALIFIED_FOLLOW_UP_RULE = "qualified-lead-follow-up";

export function calculateQualifiedFollowUpDueDate(qualifiedAt: Date): Date {
  const dueDate = new Date(Date.UTC(qualifiedAt.getUTCFullYear(), qualifiedAt.getUTCMonth(), qualifiedAt.getUTCDate() + 2));
  dueDate.setUTCHours(23, 59, 59, 999);
  return dueDate;
}

export const workflowAutomationService = {
  async onLeadQualified(tx: Prisma.TransactionClient, lead: {
    id: string;
    fullName: string;
    assignedToId: string | null;
  }, qualifiedAt = new Date()) {
    if (!lead.assignedToId) {
      throw new ValidationError("Assign this lead to a sales representative before qualifying it so the follow-up can be assigned.");
    }

    const owner = await tx.user.findUnique({ where: { id: lead.assignedToId }, select: { id: true, isActive: true } });
    if (!owner || !owner.isActive) {
      throw new ValidationError("The lead owner is inactive. Assign it to an active sales representative before qualifying it.");
    }

    const previousEvents = await tx.automationEvent.count({
      where: { ruleName: QUALIFIED_FOLLOW_UP_RULE, entityType: "Lead", entityId: lead.id },
    });
    const dueDate = calculateQualifiedFollowUpDueDate(qualifiedAt);
    await tx.automationEvent.create({
      data: {
        ruleName: QUALIFIED_FOLLOW_UP_RULE,
        entityType: "Lead",
        entityId: lead.id,
        idempotencyKey: `${QUALIFIED_FOLLOW_UP_RULE}:${lead.id}:${previousEvents + 1}`,
        payloadJson: { assignedToId: owner.id, dueDate: dueDate.toISOString() },
      },
    });
    const task = await tx.task.create({
      data: {
        title: `Follow up with ${lead.fullName}`.slice(0, 160),
        description: "Automatically created when this lead became Qualified.",
        dueDate,
        status: "PENDING",
        assignedToId: owner.id,
        leadId: lead.id,
      },
      select: { id: true, title: true, dueDate: true, status: true },
    });
    await tx.notification.create({
      data: {
        userId: owner.id,
        type: "TASK_CREATED",
        title: "Qualified lead follow-up scheduled",
        message: `A follow-up task for ${lead.fullName} is due ${dueDate.toISOString().slice(0, 10)}.`,
        linkUrl: `/tasks/${task.id}`,
      },
    });

    return { followUpTask: task };
  },
};
