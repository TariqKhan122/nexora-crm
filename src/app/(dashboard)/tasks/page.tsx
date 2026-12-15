import { redirect } from "next/navigation";
import { getCurrentServerUser } from "@/lib/auth/session";
import { userRepository } from "@/repositories/user.repo";
import { contactService } from "@/services/contact.service";
import { dealService } from "@/services/deal.service";
import { leadService } from "@/services/lead.service";
import { taskService } from "@/services/task.service";
import { TasksDirectory } from "@/components/tasks/tasks-directory";

export const dynamic = "force-dynamic";

export default async function TasksPage({ searchParams }: { searchParams: Promise<{ search?: string }> }) {
  const user = await getCurrentServerUser();
  if (!user) redirect("/login");
  const search = (await searchParams).search ?? "";
  const [tasks, leads, contacts, deals, users] = await Promise.all([
    taskService.listTasks(user, { search, page: "1", pageSize: "10", sortBy: "dueDate", sortOrder: "asc" }),
    leadService.listLeads(user, { page: "1", pageSize: "100" }),
    contactService.listContacts(user, { page: "1", pageSize: "100" }),
    dealService.listDeals(user, { page: "1", pageSize: "100" }),
    user.role === "ADMIN" ? userRepository.listAll() : Promise.resolve([]),
  ]);
  return <TasksDirectory
    isAdmin={user.role === "ADMIN"}
    currentUserId={user.id}
    initialSearch={search}
    initialItems={tasks.items.map((task) => ({
      id: task.id, title: task.title, description: task.description, dueDate: task.dueDate.toISOString(), status: task.status,
      assignedToId: task.assignedToId, completedAt: task.completedAt?.toISOString() ?? null,
      createdAt: task.createdAt.toISOString(), updatedAt: task.updatedAt.toISOString(), assignedTo: task.assignedTo,
      lead: task.lead, contact: task.contact, deal: task.deal,
    }))}
    initialPagination={tasks.pagination}
    initialSummary={tasks.summary}
    owners={users.filter((entry) => entry.isActive).map((entry) => ({ id: entry.id, label: `${entry.name} (${entry.role === "ADMIN" ? "Admin" : "Rep"})` }))}
    leads={leads.items.map((lead) => ({ id: lead.id, label: `${lead.fullName} (${lead.email})` }))}
    contacts={contacts.items.map((contact) => ({ id: contact.id, label: `${contact.name} (${contact.email})` }))}
    deals={deals.items.map((deal) => ({ id: deal.id, label: `${deal.title} (${deal.stage.replaceAll("_", " ")})` }))}
  />;
}
