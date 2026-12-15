import { redirect } from "next/navigation";
import { getCurrentServerUser } from "@/lib/auth/session";
import { leadService } from "@/services/lead.service";
import { companyService } from "@/services/company.service";
import { contactService } from "@/services/contact.service";
import { userRepository } from "@/repositories/user.repo";
import { LeadsDirectory } from "@/components/leads/leads-directory";

export const dynamic = "force-dynamic";

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string }>;
}) {
  const user = await getCurrentServerUser();
  if (!user) redirect("/login");

  const resolvedSearch = (await searchParams)?.search ?? "";

  const [leadResult, companiesResult, contactsResult, allUsers] =
    await Promise.all([
      leadService.listLeads(user, {
        ...(resolvedSearch ? { search: resolvedSearch } : {}),
        page: "1",
        pageSize: "10",
      }),
      companyService.listCompanies(user, { page: "1", pageSize: "100" }),
      contactService.listContacts(user, { page: "1", pageSize: "100" }),
      user.role === "ADMIN" ? userRepository.listAll() : Promise.resolve([]),
    ]);

  const initialItems = leadResult.items.map((l) => ({
    id: l.id,
    fullName: l.fullName,
    email: l.email,
    phone: l.phone,
    companyName: l.companyName,
    companyId: l.companyId,
    contactId: l.contactId,
    source: l.source,
    status: l.status,
    priority: l.priority,
    notes: l.notes,
    assignedToId: l.assignedToId,
    archivedAt: l.archivedAt ? l.archivedAt.toISOString() : null,
    createdAt: l.createdAt.toISOString(),
    updatedAt: l.updatedAt.toISOString(),
    assignedTo: l.assignedTo
      ? {
          id: l.assignedTo.id,
          name: l.assignedTo.name,
          email: l.assignedTo.email,
        }
      : null,
    company: l.company,
    contact: l.contact,
  }));

  const owners = allUsers
    .filter((u) => u.isActive)
    .map((u) => ({ id: u.id, label: `${u.name} (${u.role === "ADMIN" ? "Admin" : "Rep"})` }));

  const companies = companiesResult.items.map((c) => ({
    id: c.id,
    label: c.name,
  }));

  const contacts = contactsResult.items.map((c) => ({
    id: c.id,
    label: `${c.name} (${c.email})`,
  }));

  return (
    <LeadsDirectory
      isAdmin={user.role === "ADMIN"}
      initialSearch={resolvedSearch}
      initialItems={initialItems}
      initialPagination={leadResult.pagination}
      owners={owners}
      companies={companies}
      contacts={contacts}
    />
  );
}
