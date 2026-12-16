import { redirect } from "next/navigation";
import { getCurrentServerUser } from "@/lib/auth/session";
import { companyService } from "@/services/company.service";
import { contactService } from "@/services/contact.service";
import { dealService } from "@/services/deal.service";
import { leadService } from "@/services/lead.service";
import { userRepository } from "@/repositories/user.repo";
import { DealsDirectory } from "@/components/deals/deals-directory";

export const dynamic = "force-dynamic";

export default async function DealsPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string }>;
}) {
  const user = await getCurrentServerUser();
  if (!user) redirect("/login");
  const resolvedSearch = (await searchParams).search ?? "";

  const [dealResult, leadResult, companyResult, contactResult, users] = await Promise.all([
    dealService.listDeals(user, { search: resolvedSearch, page: "1", pageSize: "10" }),
    leadService.listLeads(user, { page: "1", pageSize: "100" }),
    companyService.listCompanies(user, { page: "1", pageSize: "100" }),
    contactService.listContacts(user, { page: "1", pageSize: "100" }),
    user.role === "ADMIN" ? userRepository.listAll() : Promise.resolve([]),
  ]);

  return <DealsDirectory
    isAdmin={user.role === "ADMIN"}
    currentUserId={user.id}
    initialSearch={resolvedSearch}
    initialPagination={dealResult.pagination}
    initialItems={dealResult.items.map((deal) => ({
      id: deal.id,
      title: deal.title,
      estimatedValue: deal.estimatedValue.toString(),
      expectedCloseDate: deal.expectedCloseDate?.toISOString() ?? null,
      stage: deal.stage,
      assignedToId: deal.assignedToId,
      leadId: deal.leadId ?? "",
      companyId: deal.companyId ?? "",
      contactId: deal.contactId ?? "",
      archivedAt: deal.archivedAt?.toISOString() ?? null,
      createdAt: deal.createdAt.toISOString(),
      assignedTo: deal.assignedTo,
      lead: deal.lead,
      company: deal.company,
      contact: deal.contact,
    }))}
    owners={users.filter((entry) => entry.isActive).map((entry) => ({ id: entry.id, label: `${entry.name} (${entry.role === "ADMIN" ? "Admin" : "Rep"})` }))}
    leads={leadResult.items.map((lead) => ({ id: lead.id, label: `${lead.fullName} (${lead.email})` }))}
    companies={companyResult.items.map((company) => ({ id: company.id, label: company.name }))}
    contacts={contactResult.items.map((contact) => ({ id: contact.id, label: `${contact.name} (${contact.email})` }))}
  />;
}
