"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArchiveRestore,
  Briefcase,
  Building2,
  Mail,
  Pencil,
  Phone,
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
import { ContactFormDialog } from "@/components/contacts/contact-form-dialog";
import type { SelectOption } from "@/components/leads/lead-form-dialog";
import { formatCurrency, formatDate } from "@/lib/utils/format";
import { ActivityTimeline, type ActivityItem } from "@/components/activities/activity-timeline";

export interface ContactDetailData {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  companyId: string | null;
  archivedAt: string | null;
  createdAt: string;
  company: {
    id: string;
    name: string;
    website: string | null;
    industry: string | null;
  } | null;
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
  activities: ActivityItem[];
}

export function ContactDetailView({
  contact,
  companies,
  isAdmin,
}: {
  contact: ContactDetailData;
  companies: SelectOption[];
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
        const nextArchive = !contact.archivedAt;
        const response = await fetch(`/api/contacts/${contact.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ archived: nextArchive }),
        });
        const json = await response.json();
        if (!response.ok) {
          toast.error(json?.error?.message ?? "Failed to update contact.");
          return;
        }
        toast.success(nextArchive ? "Contact archived." : "Contact restored.");
        setConfirmMode(null);
        router.refresh();
      } else {
        const response = await fetch(`/api/contacts/${contact.id}`, {
          method: "DELETE",
        });
        const json = await response.json();
        if (!response.ok) {
          toast.error(json?.error?.message ?? "Could not delete contact.");
          setConfirmMode(null);
          return;
        }
        toast.success("Contact deleted.");
        router.push("/contacts");
        router.refresh();
      }
    } catch {
      toast.error("Network error while updating contact.");
    } finally {
      setMutating(false);
    }
  }

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: "Contacts", href: "/contacts" },
          { label: contact.name },
        ]}
      />

      <PageHeader
        title={contact.name}
        description={contact.email}
        badge={
          contact.archivedAt ? (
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
                  {contact.archivedAt ? (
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Contact Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-2.5 text-sm">
              <Mail className="h-4 w-4 text-slate-400" />
              <div>
                <p className="text-xs text-slate-500">Email</p>
                <p className="font-medium text-slate-900">{contact.email}</p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 text-sm">
              <Phone className="h-4 w-4 text-slate-400" />
              <div>
                <p className="text-xs text-slate-500">Phone</p>
                <p className="font-medium text-slate-900">
                  {contact.phone ?? "—"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 text-sm">
              <Building2 className="h-4 w-4 text-slate-400" />
              <div>
                <p className="text-xs text-slate-500">Company</p>
                {contact.company ? (
                  <Link
                    href={`/companies/${contact.company.id}`}
                    className="font-medium text-indigo-600 hover:underline"
                  >
                    {contact.company.name}
                  </Link>
                ) : (
                  <p className="text-slate-500">—</p>
                )}
              </div>
            </div>
            <p className="border-t border-slate-100 pt-3 text-xs text-slate-500">
              Added {formatDate(contact.createdAt)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-4 w-4 text-indigo-600" />
              Associated Leads ({contact.leads.length})
            </CardTitle>
            <CardDescription>
              Authorized leads linked to this contact.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {contact.leads.length === 0 ? (
              <p className="text-xs text-slate-500">No authorized leads linked.</p>
            ) : (
              <div className="space-y-2.5">
                {contact.leads.map((lead) => (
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
              Associated Deals ({contact.deals.length})
            </CardTitle>
            <CardDescription>
              Authorized deals involving this contact.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {contact.deals.length === 0 ? (
              <p className="text-xs text-slate-500">No authorized deals linked.</p>
            ) : (
              <div className="space-y-2.5">
                {contact.deals.map((deal) => (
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

      <ActivityTimeline activities={contact.activities} targetType="contact" targetId={contact.id} title={`Activity history (${contact.activities.length})`} />

      <ContactFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        companies={companies}
        initialData={{
          id: contact.id,
          name: contact.name,
          email: contact.email,
          phone: contact.phone ?? "",
          companyId: contact.companyId ?? "",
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
            ? `Delete ${contact.name}?`
            : contact.archivedAt
              ? `Restore ${contact.name}?`
              : `Archive ${contact.name}?`
        }
        description={
          confirmMode === "delete"
            ? "Contacts referenced by leads, deals, tasks, or activities cannot be deleted and must be archived instead."
            : contact.archivedAt
              ? "This contact will reappear in active lists."
              : "Archiving hides this contact while keeping linked records intact."
        }
        confirmLabel={
          confirmMode === "delete"
            ? "Delete Contact"
            : contact.archivedAt
              ? "Restore"
              : "Archive"
        }
        variant={
          confirmMode === "delete" || !contact.archivedAt
            ? "destructive"
            : "default"
        }
        loading={mutating}
        onConfirm={handleConfirm}
      />
    </div>
  );
}
