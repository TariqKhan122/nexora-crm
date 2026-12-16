import { notFound, redirect } from "next/navigation";
import { ForbiddenError, NotFoundError } from "@/lib/api/errors";
import { getCurrentServerUser } from "@/lib/auth/session";
import { AccessDeniedState } from "@/components/shared/access-denied-state";
import { DealDetailView } from "@/components/deals/deal-detail-view";
import { userRepository } from "@/repositories/user.repo";
import { companyService } from "@/services/company.service";
import { contactService } from "@/services/contact.service";
import { dealService } from "@/services/deal.service";
import { leadService } from "@/services/lead.service";

export const dynamic = "force-dynamic";

export default async function DealDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentServerUser();
  if (!user) redirect("/login");
  const { id } = await params;

  let deal;
  try {
    deal = await dealService.getDealById(user, id);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    if (error instanceof ForbiddenError) return <AccessDeniedState backHref="/deals" backLabel="Back to Deals" message="You do not have permission to view this deal." />;
    throw error;
  }

  const [leadResult, companyResult, contactResult, users] = await Promise.all([
    leadService.listLeads(user, { page: "1", pageSize: "100" }),
    companyService.listCompanies(user, { page: "1", pageSize: "100" }),
    contactService.listContacts(user, { page: "1", pageSize: "100" }),
    user.role === "ADMIN" ? userRepository.listAll() : Promise.resolve([]),
  ]);

  return <DealDetailView
    isAdmin={user.role === "ADMIN"}
    owners={users.filter((entry) => entry.isActive).map((entry) => ({ id: entry.id, label: entry.name }))}
    leads={leadResult.items.map((lead) => ({ id: lead.id, label: `${lead.fullName} (${lead.email})` }))}
    companies={companyResult.items.map((company) => ({ id: company.id, label: company.name }))}
    contacts={contactResult.items.map((contact) => ({ id: contact.id, label: `${contact.name} (${contact.email})` }))}
    deal={{
      id: deal.id,
      title: deal.title,
      estimatedValue: deal.estimatedValue.toString(),
      expectedCloseDate: deal.expectedCloseDate?.toISOString() ?? null,
      stage: deal.stage,
      assignedToId: deal.assignedToId,
      leadId: deal.leadId,
      companyId: deal.companyId,
      contactId: deal.contactId,
      archivedAt: deal.archivedAt?.toISOString() ?? null,
      createdAt: deal.createdAt.toISOString(),
      updatedAt: deal.updatedAt.toISOString(),
      assignedTo: deal.assignedTo,
      lead: deal.lead,
      company: deal.company,
      contact: deal.contact,
      stageHistory: deal.stageHistory.map((entry) => ({
        id: entry.id,
        fromStage: entry.fromStage,
        toStage: entry.toStage,
        changedAt: entry.changedAt.toISOString(),
        changedBy: entry.changedBy,
      })),
      activities: deal.activities.map((activity) => ({
        id: activity.id,
        type: activity.type,
        content: activity.content,
        createdAt: activity.createdAt.toISOString(),
        createdBy: activity.createdBy,
      })),
    }}
  />;
}
