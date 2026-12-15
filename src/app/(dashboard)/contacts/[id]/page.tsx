import { notFound, redirect } from "next/navigation";
import { ForbiddenError, NotFoundError } from "@/lib/api/errors";
import { getCurrentServerUser } from "@/lib/auth/session";
import { companyService } from "@/services/company.service";
import { contactService } from "@/services/contact.service";
import { ContactDetailView } from "@/components/contacts/contact-detail-view";
import { AccessDeniedState } from "@/components/shared/access-denied-state";

export const dynamic = "force-dynamic";

export default async function ContactDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentServerUser();
  if (!user) redirect("/login");

  const { id } = await params;

  let contact;
  try {
    contact = await contactService.getContactById(user, id);
  } catch (error) {
    if (error instanceof NotFoundError) {
      notFound();
    }
    if (error instanceof ForbiddenError) {
      return (
        <AccessDeniedState
          backHref="/contacts"
          backLabel="Back to Contacts"
          message="You do not have permission to view a contact associated exclusively with another representative's records."
        />
      );
    }
    throw error;
  }

  const companyResult = await companyService.listCompanies(user, {
    page: "1",
    pageSize: "100",
  });

  return (
    <ContactDetailView
      isAdmin={user.role === "ADMIN"}
      companies={companyResult.items.map((c) => ({ id: c.id, label: c.name }))}
      contact={{
        id: contact.id,
        name: contact.name,
        email: contact.email,
        phone: contact.phone,
        companyId: contact.companyId,
        archivedAt: contact.archivedAt ? contact.archivedAt.toISOString() : null,
        createdAt: contact.createdAt.toISOString(),
        company: contact.company,
        leads: contact.leads.map((l) => ({
          id: l.id,
          fullName: l.fullName,
          email: l.email,
          status: l.status,
          priority: l.priority,
          assignedTo: l.assignedTo,
        })),
        deals: contact.deals.map((d) => ({
          id: d.id,
          title: d.title,
          estimatedValue: d.estimatedValue.toString(),
          stage: d.stage,
          expectedCloseDate: d.expectedCloseDate
            ? d.expectedCloseDate.toISOString()
            : null,
          assignedTo: d.assignedTo,
        })),
        activities: contact.activities.map((activity) => ({
          id: activity.id,
          type: activity.type,
          content: activity.content,
          createdAt: activity.createdAt.toISOString(),
          createdBy: activity.createdBy,
        })),
      }}
    />
  );
}
