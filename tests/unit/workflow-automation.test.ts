import { describe, expect, it, vi } from "vitest";
import { calculateQualifiedFollowUpDueDate, workflowAutomationService } from "@/services/workflow-automation.service";

describe("qualified lead follow-up automation", () => {
  it("sets the due date to end of day two UTC calendar days after qualification", () => {
    expect(calculateQualifiedFollowUpDueDate(new Date("2026-12-31T18:45:12.000Z")).toISOString()).toBe("2027-01-02T23:59:59.999Z");
    expect(calculateQualifiedFollowUpDueDate(new Date("2026-03-07T02:00:00.000Z")).toISOString()).toBe("2026-03-09T23:59:59.999Z");
  });

  it("creates one database-keyed event, pending linked task, and owner notification", async () => {
    const tx = {
      user: { findUnique: vi.fn().mockResolvedValue({ id: "rep_1", isActive: true }) },
      automationEvent: { count: vi.fn().mockResolvedValue(2), create: vi.fn().mockResolvedValue({}) },
      task: { create: vi.fn().mockResolvedValue({ id: "task_1", title: "Follow up with Rae", dueDate: new Date("2026-12-17T23:59:59.999Z"), status: "PENDING" }) },
      notification: { create: vi.fn().mockResolvedValue({}) },
    };
    const result = await workflowAutomationService.onLeadQualified(tx as never, { id: "lead_1", fullName: "Rae", assignedToId: "rep_1" }, new Date("2026-12-15T10:00:00Z"));
    expect(tx.automationEvent.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ idempotencyKey: "qualified-lead-follow-up:lead_1:3", entityId: "lead_1" }) }));
    expect(tx.task.create).toHaveBeenCalledWith({ data: expect.objectContaining({ title: "Follow up with Rae", status: "PENDING", dueDate: new Date("2026-12-17T23:59:59.999Z"), assignedToId: "rep_1", leadId: "lead_1" }), select: expect.any(Object) });
    expect(tx.notification.create).toHaveBeenCalledWith({ data: expect.objectContaining({ userId: "rep_1", type: "TASK_CREATED", linkUrl: "/tasks/task_1" }) });
    expect(result.followUpTask.id).toBe("task_1");
  });

  it("does not record an event or create a task for an unassigned lead", async () => {
    const tx = { user: { findUnique: vi.fn() }, automationEvent: { count: vi.fn(), create: vi.fn() }, task: { create: vi.fn() }, notification: { create: vi.fn() } };
    await expect(workflowAutomationService.onLeadQualified(tx as never, { id: "lead_1", fullName: "Rae", assignedToId: null })).rejects.toThrow("Assign this lead");
    expect(tx.automationEvent.create).not.toHaveBeenCalled();
    expect(tx.task.create).not.toHaveBeenCalled();
  });

  it("propagates task failure so the enclosing database transaction can roll back", async () => {
    const tx = {
      user: { findUnique: vi.fn().mockResolvedValue({ id: "rep_1", isActive: true }) },
      automationEvent: { count: vi.fn().mockResolvedValue(0), create: vi.fn().mockResolvedValue({}) },
      task: { create: vi.fn().mockRejectedValue(new Error("task persistence failed")) },
      notification: { create: vi.fn() },
    };
    await expect(workflowAutomationService.onLeadQualified(tx as never, { id: "lead_1", fullName: "Rae", assignedToId: "rep_1" })).rejects.toThrow("task persistence failed");
    expect(tx.automationEvent.create).toHaveBeenCalledOnce();
    expect(tx.notification.create).not.toHaveBeenCalled();
  });
});
