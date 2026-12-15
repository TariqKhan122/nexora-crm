import { redirect } from "next/navigation";
import { getCurrentServerUser } from "@/lib/auth/session";
import { companyService } from "@/services/company.service";
import { CompaniesDirectory } from "@/components/companies/companies-directory";

export const dynamic = "force-dynamic";

export default async function CompaniesPage() {
  const user = await getCurrentServerUser();
  if (!user) redirect("/login");

  const result = await companyService.listCompanies(user, {
    page: "1",
    pageSize: "10",
  });

  return (
    <CompaniesDirectory
      isAdmin={user.role === "ADMIN"}
      initialItems={result.items.map((c) => ({
        id: c.id,
        name: c.name,
        website: c.website,
        industry: c.industry,
        archivedAt: c.archivedAt ? c.archivedAt.toISOString() : null,
        createdAt: c.createdAt.toISOString(),
        _count: c._count,
      }))}
      initialPagination={result.pagination}
    />
  );
}
