import { notFound, redirect } from "next/navigation";
import { ForbiddenError, NotFoundError } from "@/lib/api/errors";
import { getCurrentServerUser } from "@/lib/auth/session";
import { leadService } from "@/services/lead.service";
import { companyService } from "@/services/company.service";
import { contactService } from "@/services/contact.service";
import { userRepository } from "@/repositories/user.repo";
import { LeadDetailView } from "@/components/leads/lead-detail-view";
import { AccessDeniedState } from "@/components/shared/access-denied-state";

export const dynamic = "force-dynamic";

export default async function LeadDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentServerUser();
  if (!user) redirect("/login");

  const { id } = await params;

  let lead;
  try {
    lead = await leadService.getLeadById(user, id);
  } catch (error) {
    if (error instanceof NotFoundError) {
      notFound();
    }
    if (error instanceof ForbiddenError) {
      return (
        <AccessDeniedState
          backHref="/leads"
          backLabel="Back to Leads"
          message="You do not have permission to view a lead assigned to another representative."
        />
      );
    }
    throw error;
  }

  const [companiesResult, contactsResult, allUsers] = await Promise.all([
    companyService.listCompanies(user, { page: "1", pageSize: "100" }),
    contactService.listContacts(user, { page: "1", pageSize: "100" }),
    user.role === "ADMIN" ? userRepository.listAll() : Promise.resolve([]),
  ]);

  return (
    <LeadDetailView
      isAdmin={user.role === "ADMIN"}
      owners={allUsers
        .filter((u) => u.isActive)
        .map((u) => ({ id: u.id, label: u.name }))}
      companies={companiesResult.items.map((c) => ({ id: c.id, label: c.name }))}
      contacts={contactsResult.items.map((c) => ({
        id: c.id,
        label: `${c.name} (${c.email})`,
      }))}
      lead={{
        id: lead.id,
        fullName: lead.fullName,
        email: lead.email,
        phone: lead.phone,
        companyName: lead.companyName,
        companyId: lead.companyId,
        contactId: lead.contactId,
        source: lead.source,
        status: lead.status,
        priority: lead.priority,
        notes: lead.notes,
        assignedToId: lead.assignedToId,
        archivedAt: lead.archivedAt ? lead.archivedAt.toISOString() : null,
        createdAt: lead.createdAt.toISOString(),
        updatedAt: lead.updatedAt.toISOString(),
        assignedTo: lead.assignedTo
          ? {
              id: lead.assignedTo.id,
              name: lead.assignedTo.name,
              email: lead.assignedTo.email,
            }
          : null,
        company: lead.company,
        contact: lead.contact,
        deals: lead.deals.map((d) => ({
          id: d.id,
          title: d.title,
          estimatedValue: d.estimatedValue.toString(),
          stage: d.stage,
          expectedCloseDate: d.expectedCloseDate
            ? d.expectedCloseDate.toISOString()
            : null,
          assignedTo: d.assignedTo,
        })),
        tasks: lead.tasks.map((t) => ({
          id: t.id,
          title: t.title,
          dueDate: t.dueDate.toISOString(),
          status: t.status,
          assignedTo: t.assignedTo,
        })),
        activities: lead.activities.map((a) => ({
          id: a.id,
          type: a.type,
          content: a.content,
          createdAt: a.createdAt.toISOString(),
          createdBy: a.createdBy,
        })),
      }}
    />
  );
}
