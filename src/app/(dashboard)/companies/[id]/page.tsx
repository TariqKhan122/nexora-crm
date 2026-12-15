import { notFound, redirect } from "next/navigation";
import { ForbiddenError, NotFoundError } from "@/lib/api/errors";
import { getCurrentServerUser } from "@/lib/auth/session";
import { companyService } from "@/services/company.service";
import { CompanyDetailView } from "@/components/companies/company-detail-view";
import { AccessDeniedState } from "@/components/shared/access-denied-state";

export const dynamic = "force-dynamic";

export default async function CompanyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentServerUser();
  if (!user) redirect("/login");

  const { id } = await params;

  let company;
  try {
    company = await companyService.getCompanyById(user, id);
  } catch (error) {
    if (error instanceof NotFoundError) {
      notFound();
    }
    if (error instanceof ForbiddenError) {
      return (
        <AccessDeniedState
          backHref="/companies"
          backLabel="Back to Companies"
          message="You do not have permission to view a company associated exclusively with another representative's records."
        />
      );
    }
    throw error;
  }

  return (
    <CompanyDetailView
      isAdmin={user.role === "ADMIN"}
      company={{
        id: company.id,
        name: company.name,
        website: company.website,
        industry: company.industry,
        archivedAt: company.archivedAt ? company.archivedAt.toISOString() : null,
        createdAt: company.createdAt.toISOString(),
        updatedAt: company.updatedAt.toISOString(),
        contacts: company.contacts.map((c) => ({
          id: c.id,
          name: c.name,
          email: c.email,
          phone: c.phone,
        })),
        leads: company.leads.map((l) => ({
          id: l.id,
          fullName: l.fullName,
          email: l.email,
          status: l.status,
          priority: l.priority,
          assignedTo: l.assignedTo,
        })),
        deals: company.deals.map((d) => ({
          id: d.id,
          title: d.title,
          estimatedValue: d.estimatedValue.toString(),
          stage: d.stage,
          expectedCloseDate: d.expectedCloseDate
            ? d.expectedCloseDate.toISOString()
            : null,
          assignedTo: d.assignedTo,
        })),
      }}
    />
  );
}
