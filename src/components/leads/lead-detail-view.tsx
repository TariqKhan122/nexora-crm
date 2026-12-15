"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArchiveRestore,
  Briefcase,
  Building2,
  CheckSquare,
  Contact2,
  Mail,
  MessageSquare,
  Pencil,
  Phone,
  Trash2,
  UserCheck,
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
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import {
  DealStageBadge,
  LeadStatusBadge,
  PriorityBadge,
  TaskStatusBadge,
} from "@/components/shared/status-badge";
import {
  LeadFormDialog,
  type SelectOption,
} from "@/components/leads/lead-form-dialog";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/utils/format";

export interface LeadDetailData {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  companyName: string | null;
  companyId: string | null;
  contactId: string | null;
  source: "WEBSITE" | "REFERRAL" | "SOCIAL_MEDIA" | "OTHER";
  status: "NEW" | "CONTACTED" | "QUALIFIED" | "CONVERTED" | "LOST";
  priority: "LOW" | "MEDIUM" | "HIGH";
  notes: string | null;
  assignedToId: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  assignedTo: { id: string; name: string; email: string } | null;
  company: {
    id: string;
    name: string;
    website: string | null;
    industry: string | null;
  } | null;
  contact: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
  } | null;
  deals: Array<{
    id: string;
    title: string;
    estimatedValue: string;
    stage: string;
    expectedCloseDate: string | null;
    assignedTo: { id: string; name: string };
  }>;
  tasks: Array<{
    id: string;
    title: string;
    dueDate: string;
    status: string;
    assignedTo: { id: string; name: string };
  }>;
  activities: Array<{
    id: string;
    type: string;
    content: string;
    createdAt: string;
    createdBy: { id: string; name: string };
  }>;
}

const SOURCE_LABELS: Record<LeadDetailData["source"], string> = {
  WEBSITE: "Website",
  REFERRAL: "Referral",
  SOCIAL_MEDIA: "Social Media",
  OTHER: "Other",
};

export function LeadDetailView({
  lead,
  isAdmin,
  owners,
  companies,
  contacts,
}: {
  lead: LeadDetailData;
  isAdmin: boolean;
  owners: SelectOption[];
  companies: SelectOption[];
  contacts: SelectOption[];
}) {
  const router = useRouter();
  const [editOpen, setEditOpen] = React.useState(false);
  const [confirmMode, setConfirmMode] = React.useState<
    "archive" | "delete" | null
  >(null);
  const [mutating, setMutating] = React.useState(false);

  async function handleConfirmAction() {
    if (!confirmMode) return;
    setMutating(true);
    try {
      if (confirmMode === "archive") {
        const nextArchive = !lead.archivedAt;
        const response = await fetch(`/api/leads/${lead.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ archived: nextArchive }),
        });
        const json = await response.json();
        if (!response.ok) {
          toast.error(json?.error?.message ?? "Failed to update lead.");
          return;
        }
        toast.success(nextArchive ? "Lead archived." : "Lead restored.");
        setConfirmMode(null);
        router.refresh();
      } else {
        const response = await fetch(`/api/leads/${lead.id}`, {
          method: "DELETE",
        });
        const json = await response.json();
        if (!response.ok) {
          toast.error(json?.error?.message ?? "Could not delete lead.");
          setConfirmMode(null);
          return;
        }
        toast.success("Lead permanently deleted.");
        router.push("/leads");
        router.refresh();
      }
    } catch {
      toast.error("Network error while updating lead.");
    } finally {
      setMutating(false);
    }
  }

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[{ label: "Leads", href: "/leads" }, { label: lead.fullName }]}
      />

      <PageHeader
        title={lead.fullName}
        description={lead.email}
        badge={
          <div className="flex items-center gap-2">
            <LeadStatusBadge status={lead.status} />
            <PriorityBadge priority={lead.priority} />
            {lead.archivedAt && <Badge variant="outline">Archived</Badge>}
          </div>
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
              Edit Lead
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmMode("archive")}
            >
              {lead.archivedAt ? (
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
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Main Column */}
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Lead Profile &amp; Notes</CardTitle>
              <CardDescription>
                Core contact fields, acquisition source, and qualification notes.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex items-center gap-2.5 text-sm">
                  <Mail className="h-4 w-4 text-slate-400" />
                  <div>
                    <p className="text-xs text-slate-500">Email</p>
                    <p className="font-medium text-slate-900">{lead.email}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 text-sm">
                  <Phone className="h-4 w-4 text-slate-400" />
                  <div>
                    <p className="text-xs text-slate-500">Phone</p>
                    <p className="font-medium text-slate-900">
                      {lead.phone ?? "—"}
                    </p>
                  </div>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Lead Source</p>
                  <p className="mt-0.5 text-sm font-medium text-slate-900">
                    {SOURCE_LABELS[lead.source]}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Company (Text)</p>
                  <p className="mt-0.5 text-sm font-medium text-slate-900">
                    {lead.companyName ?? "—"}
                  </p>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <p className="text-xs font-medium text-slate-500">Notes</p>
                <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                  {lead.notes ?? "No qualification notes recorded yet."}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Related Deals (Read-Only in Phase 03) */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Briefcase className="h-4 w-4 text-indigo-600" />
                  Related Deals ({lead.deals.length})
                </CardTitle>
                <CardDescription>
                  Sales opportunities linked to this lead (pipeline editing
                  activates in Phase 04).
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              {lead.deals.length === 0 ? (
                <EmptyState
                  icon={Briefcase}
                  title="No deals linked yet"
                  description="Deals linked to this lead will appear here."
                />
              ) : (
                <div className="divide-y divide-slate-100">
                  {lead.deals.map((deal) => (
                    <div
                      key={deal.id}
                      className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
                    >
                      <div>
                        <p className="text-sm font-medium text-slate-900">
                          {deal.title}
                        </p>
                        <p className="text-xs text-slate-500">
                          Owner: {deal.assignedTo.name} • Close:{" "}
                          {formatDate(deal.expectedCloseDate)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="text-sm font-semibold text-slate-900 tabular-nums">
                          {formatCurrency(Number(deal.estimatedValue))}
                        </span>
                        <DealStageBadge stage={deal.stage} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Related Activities & Tasks (Read-Only in Phase 03) */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-indigo-600" />
                  Activities ({lead.activities.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {lead.activities.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No activity notes recorded yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {lead.activities.map((activity) => (
                      <div
                        key={activity.id}
                        className="rounded-md border border-slate-100 bg-slate-50/70 p-3"
                      >
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span className="font-semibold text-slate-700">
                            {activity.type}
                          </span>
                          <span>{formatDateTime(activity.createdAt)}</span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-700">
                          {activity.content}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-400">
                          By {activity.createdBy.name}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CheckSquare className="h-4 w-4 text-indigo-600" />
                  Follow-up Tasks ({lead.tasks.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {lead.tasks.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No follow-up tasks linked yet.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {lead.tasks.map((task) => (
                      <div
                        key={task.id}
                        className="flex items-start justify-between gap-2 rounded-md border border-slate-100 p-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-slate-900">
                            {task.title}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            Due {formatDate(task.dueDate)} •{" "}
                            {task.assignedTo.name}
                          </p>
                        </div>
                        <TaskStatusBadge status={task.status} />
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Sidebar Column */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-indigo-600" />
                Ownership
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {lead.assignedTo ? (
                <div>
                  <p className="font-medium text-slate-900">
                    {lead.assignedTo.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {lead.assignedTo.email}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-slate-500">Unassigned lead</p>
              )}
              <div className="border-t border-slate-100 pt-3 text-xs text-slate-500 space-y-1">
                <p>Created: {formatDateTime(lead.createdAt)}</p>
                <p>Updated: {formatDateTime(lead.updatedAt)}</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-indigo-600" />
                Linked Company
              </CardTitle>
            </CardHeader>
            <CardContent>
              {lead.company ? (
                <div className="space-y-1.5">
                  <Link
                    href={`/companies/${lead.company.id}`}
                    className="text-sm font-semibold text-indigo-600 hover:underline"
                  >
                    {lead.company.name}
                  </Link>
                  {lead.company.industry && (
                    <p className="text-xs text-slate-500">
                      {lead.company.industry}
                    </p>
                  )}
                  {lead.company.website && (
                    <p className="truncate text-xs text-slate-500">
                      {lead.company.website}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  No company record linked yet.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Contact2 className="h-4 w-4 text-indigo-600" />
                Linked Contact
              </CardTitle>
            </CardHeader>
            <CardContent>
              {lead.contact ? (
                <div className="space-y-1">
                  <Link
                    href={`/contacts/${lead.contact.id}`}
                    className="text-sm font-semibold text-indigo-600 hover:underline"
                  >
                    {lead.contact.name}
                  </Link>
                  <p className="text-xs text-slate-500">{lead.contact.email}</p>
                  {lead.contact.phone && (
                    <p className="text-xs text-slate-500">
                      {lead.contact.phone}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  No contact record linked yet.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <LeadFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        isAdmin={isAdmin}
        owners={owners}
        companies={companies}
        contacts={contacts}
        initialData={{
          id: lead.id,
          fullName: lead.fullName,
          email: lead.email,
          phone: lead.phone ?? "",
          companyName: lead.companyName ?? "",
          companyId: lead.companyId ?? "",
          contactId: lead.contactId ?? "",
          source: lead.source,
          status: lead.status,
          priority: lead.priority,
          assignedToId: lead.assignedToId ?? "",
          notes: lead.notes ?? "",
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
            ? `Permanently delete ${lead.fullName}?`
            : lead.archivedAt
              ? `Restore ${lead.fullName}?`
              : `Archive ${lead.fullName}?`
        }
        description={
          confirmMode === "delete"
            ? "Permanent deletion is only allowed if no deals or tasks reference this lead. Otherwise, archive the lead to preserve history."
            : lead.archivedAt
              ? "This lead will be restored to active lists."
              : "Archiving removes this lead from active lists without losing linked records."
        }
        confirmLabel={
          confirmMode === "delete"
            ? "Delete Lead"
            : lead.archivedAt
              ? "Restore Lead"
              : "Archive Lead"
        }
        variant={
          confirmMode === "delete" || !lead.archivedAt
            ? "destructive"
            : "default"
        }
        loading={mutating}
        onConfirm={handleConfirmAction}
      />
    </div>
  );
}
