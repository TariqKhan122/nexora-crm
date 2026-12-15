import { beforeEach, describe, expect, it, vi } from "vitest";
import { createActivitySchema, createTaskSchema, updateTaskSchema } from "@/lib/validations/crm";
import { ForbiddenError } from "@/lib/api/errors";
import type { AuthenticatedUser } from "@/lib/permissions/rbac";

const { tasks, activities, leads, contacts, deals, users } = vi.hoisted(() => ({
  tasks: { list: vi.fn(), findByIdForActor: vi.fn(), findForUpdate: vi.fn(), existsById: vi.fn(), create: vi.fn(), update: vi.fn(), updateStatus: vi.fn() },
  activities: { list: vi.fn(), create: vi.fn() },
  leads: { findRawById: vi.fn() },
  contacts: { findByIdForActor: vi.fn(), existsById: vi.fn(), canAccessById: vi.fn() },
  deals: { findByIdForActor: vi.fn(), existsById: vi.fn() },
  users: { findSafeById: vi.fn() },
}));

vi.mock("@/repositories/task.repo", () => ({ taskRepository: tasks }));
vi.mock("@/repositories/activity.repo", () => ({ activityRepository: activities }));
vi.mock("@/repositories/lead.repo", () => ({ leadRepository: leads }));
vi.mock("@/repositories/contact.repo", () => ({ contactRepository: contacts }));
vi.mock("@/repositories/deal.repo", () => ({ dealRepository: deals }));
vi.mock("@/repositories/user.repo", () => ({ userRepository: users }));

import { taskService } from "@/services/task.service";
import { activityService } from "@/services/activity.service";

const rep: AuthenticatedUser = {
  id: "rep_1", name: "Maya Lin", email: "maya@example.test", role: "SALES_REP",
  isActive: true, createdAt: new Date(), updatedAt: new Date(),
};

describe("Task and activity validation", () => {
  it("requires a real date and prevents multiple related records on a task", () => {
    expect(() => createTaskSchema.parse({ title: "Call customer", dueDate: "2026-02-31", leadId: "lead_1" })).toThrow();
    expect(() => createTaskSchema.parse({ title: "Call customer", dueDate: "2026-12-16", leadId: "lead_1", dealId: "deal_1" })).toThrow();
    expect(createTaskSchema.parse({ title: "Call customer", dueDate: "2026-12-16", description: "  " })).toMatchObject({ description: null });
  });

  it("requires an activity to have exactly one accessible related entity", () => {
    expect(() => createActivitySchema.parse({ content: "Spoke with customer" })).toThrow();
    expect(() => createActivitySchema.parse({ content: "Spoke with customer", leadId: "lead_1", dealId: "deal_1" })).toThrow();
    expect(createActivitySchema.parse({ content: "  Call completed  ", leadId: "lead_1" })).toMatchObject({ type: "NOTE", content: "Call completed" });
  });

  it("preserves omitted optional task update values and accepts explicit null description", () => {
    expect(updateTaskSchema.parse({ title: "Reschedule call" })).toEqual({ title: "Reschedule call" });
    expect(updateTaskSchema.parse({ description: null })).toEqual({ description: null });
  });
});

describe("Task and activity services", () => {
  beforeEach(() => vi.clearAllMocks());

  it("creates a representative-owned task and stores the selected due date through end of day", async () => {
    tasks.create.mockResolvedValue({ id: "task_1", lead: null, contact: null, deal: null });
    await taskService.createTask(rep, { title: "Call customer", dueDate: "2026-12-16" });
    expect(tasks.create).toHaveBeenCalledWith(expect.objectContaining({ assignedToId: rep.id, dueDate: new Date("2026-12-16T23:59:59.999Z") }));
  });

  it("rejects unauthorized task assignment and inaccessible linked leads", async () => {
    await expect(taskService.createTask(rep, { title: "Call customer", dueDate: "2026-12-16", assignedToId: "rep_2" })).rejects.toThrow(ForbiddenError);
    leads.findRawById.mockResolvedValue({ id: "lead_2", assignedToId: "rep_2", archivedAt: null });
    await expect(taskService.createTask(rep, { title: "Call customer", dueDate: "2026-12-16", leadId: "lead_2" })).rejects.toThrow(ForbiddenError);
    expect(tasks.create).not.toHaveBeenCalled();
  });

  it("does not clear omitted fields on task updates and routes status through the status service", async () => {
    tasks.findForUpdate.mockResolvedValue({ id: "task_1", assignedToId: rep.id, leadId: null, contactId: null, dealId: null });
    tasks.update.mockResolvedValue({ id: "task_1", lead: null, contact: null, deal: null });
    await taskService.updateTask(rep, "task_1", { title: "New title" });
    expect(tasks.update).toHaveBeenCalledWith("task_1", { title: "New title" });
    tasks.updateStatus.mockResolvedValue({ id: "task_1", lead: null, contact: null, deal: null, status: "COMPLETED" });
    await taskService.updateTaskStatus(rep, "task_1", { status: "COMPLETED" });
    expect(tasks.updateStatus).toHaveBeenCalledWith("task_1", rep, "COMPLETED");
  });

  it("records the current user as activity author and refuses another user's lead", async () => {
    leads.findRawById.mockResolvedValueOnce({ id: "lead_1", assignedToId: rep.id, archivedAt: null });
    activities.create.mockResolvedValue({ id: "activity_1", leadId: "lead_1", lead: { id: "lead_1", assignedToId: rep.id }, contact: null, deal: null });
    await activityService.createActivity(rep, { content: "Call completed", leadId: "lead_1" });
    expect(activities.create).toHaveBeenCalledWith(expect.objectContaining({ createdById: rep.id, leadId: "lead_1" }));

    leads.findRawById.mockResolvedValueOnce({ id: "lead_2", assignedToId: "rep_2", archivedAt: null });
    await expect(activityService.listActivities(rep, { leadId: "lead_2" })).rejects.toThrow(ForbiddenError);
  });
});
