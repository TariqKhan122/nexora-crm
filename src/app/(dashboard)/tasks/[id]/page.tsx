import { notFound, redirect } from "next/navigation";
import { ForbiddenError, NotFoundError } from "@/lib/api/errors";
import { getCurrentServerUser } from "@/lib/auth/session";
import { AccessDeniedState } from "@/components/shared/access-denied-state";
import { TaskDetailView } from "@/components/tasks/task-detail-view";
import { userRepository } from "@/repositories/user.repo";
import { contactService } from "@/services/contact.service";
import { dealService } from "@/services/deal.service";
import { leadService } from "@/services/lead.service";
import { taskService } from "@/services/task.service";

export const dynamic = "force-dynamic";

export default async function TaskDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentServerUser();
  if (!user) redirect("/login");
  const { id } = await params;
  let task;
  try { task = await taskService.getTaskById(user, id); }
  catch (error) {
    if (error instanceof NotFoundError) notFound();
    if (error instanceof ForbiddenError) return <AccessDeniedState backHref="/tasks" backLabel="Back to Tasks" message="You do not have permission to view this task." />;
    throw error;
  }
  const [leads, contacts, deals, users] = await Promise.all([
    leadService.listLeads(user, { page: "1", pageSize: "100" }),
    contactService.listContacts(user, { page: "1", pageSize: "100" }),
    dealService.listDeals(user, { page: "1", pageSize: "100" }),
    user.role === "ADMIN" ? userRepository.listAll() : Promise.resolve([]),
  ]);
  return <TaskDetailView
    isAdmin={user.role === "ADMIN"}
    currentUserId={user.id}
    owners={users.filter((entry) => entry.isActive).map((entry) => ({ id: entry.id, label: entry.name }))}
    leads={leads.items.map((lead) => ({ id: lead.id, label: `${lead.fullName} (${lead.email})` }))}
    contacts={contacts.items.map((contact) => ({ id: contact.id, label: `${contact.name} (${contact.email})` }))}
    deals={deals.items.map((deal) => ({ id: deal.id, label: `${deal.title} (${deal.stage.replaceAll("_", " ")})` }))}
    task={{
      id: task.id, title: task.title, description: task.description, dueDate: task.dueDate.toISOString(), status: task.status,
      assignedToId: task.assignedToId, completedAt: task.completedAt?.toISOString() ?? null,
      createdAt: task.createdAt.toISOString(), updatedAt: task.updatedAt.toISOString(), assignedTo: task.assignedTo,
      lead: task.lead, contact: task.contact, deal: task.deal,
    }}
  />;
}
