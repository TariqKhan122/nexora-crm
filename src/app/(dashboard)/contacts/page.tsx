import { redirect } from "next/navigation";
import { getCurrentServerUser } from "@/lib/auth/session";
import { companyService } from "@/services/company.service";
import { contactService } from "@/services/contact.service";
import { ContactsDirectory } from "@/components/contacts/contacts-directory";

export const dynamic = "force-dynamic";

export default async function ContactsPage() {
  const user = await getCurrentServerUser();
  if (!user) redirect("/login");

  const [contactResult, companyResult] = await Promise.all([
    contactService.listContacts(user, { page: "1", pageSize: "10" }),
    companyService.listCompanies(user, { page: "1", pageSize: "100" }),
  ]);

  return (
    <ContactsDirectory
      isAdmin={user.role === "ADMIN"}
      initialItems={contactResult.items.map((c) => ({
        id: c.id,
        name: c.name,
        email: c.email,
        phone: c.phone,
        companyId: c.companyId,
        archivedAt: c.archivedAt ? c.archivedAt.toISOString() : null,
        createdAt: c.createdAt.toISOString(),
        company: c.company,
        _count: c._count,
      }))}
      initialPagination={contactResult.pagination}
      companies={companyResult.items.map((c) => ({ id: c.id, label: c.name }))}
    />
  );
}
