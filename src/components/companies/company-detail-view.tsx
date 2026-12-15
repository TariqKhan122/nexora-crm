"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArchiveRestore,
  Briefcase,
  Contact2,
  Globe,
  Pencil,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { PageHeader } from "@/components/shared/page-header";
import {
  DealStageBadge,
  LeadStatusBadge,
  PriorityBadge,
} from "@/components/shared/status-badge";
import { CompanyFormDialog } from "@/components/companies/company-form-dialog";
import { formatCurrency, formatDate } from "@/lib/utils/format";

export interface CompanyDetailData {
  id: string;
  name: string;
  website: string | null;
  industry: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  contacts: Array<{
    id: string;
    name: string;
    email: string;
    phone: string | null;
  }>;
  leads: Array<{
    id: string;
    fullName: string;
    email: string;
    status: string;
    priority: string;
    assignedTo: { id: string; name: string } | null;
  }>;
  deals: Array<{
    id: string;
    title: string;
    estimatedValue: string;
    stage: string;
    expectedCloseDate: string | null;
    assignedTo: { id: string; name: string };
  }>;
}

export function CompanyDetailView({
  company,
  isAdmin,
}: {
  company: CompanyDetailData;
  isAdmin: boolean;
}) {
  const router = useRouter();
  const [editOpen, setEditOpen] = React.useState(false);
  const [confirmMode, setConfirmMode] = React.useState<
    "archive" | "delete" | null
  >(null);
  const [mutating, setMutating] = React.useState(false);

  async function handleConfirm() {
    if (!confirmMode) return;
    setMutating(true);
    try {
      if (confirmMode === "archive") {
        const nextArchive = !company.archivedAt;
        const response = await fetch(`/api/companies/${company.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ archived: nextArchive }),
        });
        const json = await response.json();
        if (!response.ok) {
          toast.error(json?.error?.message ?? "Failed to update company.");
          return;
        }
        toast.success(nextArchive ? "Company archived." : "Company restored.");
        setConfirmMode(null);
        router.refresh();
      } else {
        const response = await fetch(`/api/companies/${company.id}`, {
          method: "DELETE",
        });
        const json = await response.json();
        if (!response.ok) {
          toast.error(json?.error?.message ?? "Could not delete company.");
          setConfirmMode(null);
          return;
        }
        toast.success("Company deleted.");
        router.push("/companies");
        router.refresh();
      }
    } catch {
      toast.error("Network error while updating company.");
    } finally {
      setMutating(false);
    }
  }

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: "Companies", href: "/companies" },
          { label: company.name },
        ]}
      />

      <PageHeader
        title={company.name}
        description={company.industry ?? "Customer organization"}
        badge={
          company.archivedAt ? (
            <Badge variant="outline">Archived</Badge>
          ) : undefined
        }
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEditOpen(true)}
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </Button>
            {isAdmin && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setConfirmMode("archive")}
                >
                  {company.archivedAt ? (
                    <>
                      <ArchiveRestore className="h-3.5 w-3.5 text-emerald-600" />
                      Restore
                    </>
                  ) : (
                    <>
                      <Archive className="h-3.5 w-3.5" />
                      Archive
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setConfirmMode("delete")}
                  className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </Button>
              </>
            )}
          </>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Company Overview</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <p className="text-xs text-slate-500">Industry</p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {company.industry ?? "—"}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Website</p>
            {company.website ? (
              <a
                href={company.website}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:underline"
              >
                <Globe className="h-3.5 w-3.5" />
                {company.website}
              </a>
            ) : (
              <p className="mt-1 text-sm text-slate-500">—</p>
            )}
          </div>
          <div>
            <p className="text-xs text-slate-500">Created</p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {formatDate(company.createdAt)}
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Contact2 className="h-4 w-4 text-indigo-600" />
              Contacts ({company.contacts.length})
            </CardTitle>
            <CardDescription>People associated with this company.</CardDescription>
          </CardHeader>
          <CardContent>
            {company.contacts.length === 0 ? (
              <p className="text-xs text-slate-500">No contacts linked.</p>
            ) : (
              <div className="space-y-2.5">
                {company.contacts.map((contact) => (
                  <Link
                    key={contact.id}
                    href={`/contacts/${contact.id}`}
                    className="block rounded-md border border-slate-100 p-3 transition-colors hover:bg-slate-50"
                  >
                    <p className="text-sm font-medium text-slate-900">
                      {contact.name}
                    </p>
                    <p className="text-xs text-slate-500">{contact.email}</p>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-4 w-4 text-indigo-600" />
              Leads ({company.leads.length})
            </CardTitle>
            <CardDescription>
              Authorized leads linked to this account.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {company.leads.length === 0 ? (
              <p className="text-xs text-slate-500">No authorized leads linked.</p>
            ) : (
              <div className="space-y-2.5">
                {company.leads.map((lead) => (
                  <Link
                    key={lead.id}
                    href={`/leads/${lead.id}`}
                    className="block rounded-md border border-slate-100 p-3 transition-colors hover:bg-slate-50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-slate-900">
                        {lead.fullName}
                      </p>
                      <LeadStatusBadge status={lead.status} />
                    </div>
                    <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                      <span>{lead.assignedTo?.name ?? "Unassigned"}</span>
                      <PriorityBadge priority={lead.priority} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-indigo-600" />
              Deals ({company.deals.length})
            </CardTitle>
            <CardDescription>
              Authorized opportunities at this company.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {company.deals.length === 0 ? (
              <p className="text-xs text-slate-500">No authorized deals linked.</p>
            ) : (
              <div className="space-y-2.5">
                {company.deals.map((deal) => (
                  <div
                    key={deal.id}
                    className="rounded-md border border-slate-100 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-slate-900">
                        {deal.title}
                      </p>
                      <DealStageBadge stage={deal.stage} />
                    </div>
                    <p className="mt-1 text-xs font-semibold text-slate-700 tabular-nums">
                      {formatCurrency(Number(deal.estimatedValue))}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <CompanyFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        initialData={{
          id: company.id,
          name: company.name,
          website: company.website ?? "",
          industry: company.industry ?? "",
        }}
        onSaved={() => router.refresh()}
      />

      <ConfirmDialog
        open={Boolean(confirmMode)}
        onOpenChange={(open) => {
          if (!open) setConfirmMode(null);
        }}
        title={
          confirmMode === "delete"
            ? `Delete ${company.name}?`
            : company.archivedAt
              ? `Restore ${company.name}?`
              : `Archive ${company.name}?`
        }
        description={
          confirmMode === "delete"
            ? "Companies with associated contacts, leads, or deals cannot be deleted and must be archived instead."
            : company.archivedAt
              ? "This company will reappear in active lists."
              : "Archiving hides this company without breaking linked records."
        }
        confirmLabel={
          confirmMode === "delete"
            ? "Delete Company"
            : company.archivedAt
              ? "Restore"
              : "Archive"
        }
        variant={
          confirmMode === "delete" || !company.archivedAt
            ? "destructive"
            : "default"
        }
        loading={mutating}
        onConfirm={handleConfirm}
      />
    </div>
  );
}
