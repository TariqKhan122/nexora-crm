"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, ArrowRight, CalendarDays, Clock3, DollarSign, Pencil, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { DealFormDialog, type DealFormValues, type DealOption, type DealStageValue } from "@/components/deals/deal-form-dialog";
import { DealStageBadge } from "@/components/shared/status-badge";
import { formatCurrency, formatDate, formatDateTime, formatDecimalInput, type DecimalValue } from "@/lib/utils/format";
import { DEAL_STAGE_OPTIONS, getDealStageLabel } from "@/lib/utils/deal-stages";
import { ActivityTimeline, type ActivityItem } from "@/components/activities/activity-timeline";

export interface DealDetailData {
  id: string;
  title: string;
  estimatedValue: DecimalValue;
  expectedCloseDate: string | null;
  stage: DealStageValue;
  assignedToId: string;
  leadId: string | null;
  companyId: string | null;
  contactId: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  assignedTo: { id: string; name: string; email: string };
  lead: { id: string; fullName: string; email: string; status: string } | null;
  company: { id: string; name: string; website: string | null; industry: string | null } | null;
  contact: { id: string; name: string; email: string; phone: string | null } | null;
  stageHistory: Array<{
    id: string;
    fromStage: string | null;
    toStage: string;
    changedAt: string;
    changedBy: { id: string; name: string };
  }>;
  activities: ActivityItem[];
}

export function DealDetailView({ deal, isAdmin, owners, leads, companies, contacts }: {
  deal: DealDetailData;
  isAdmin: boolean;
  owners: DealOption[];
  leads: DealOption[];
  companies: DealOption[];
  contacts: DealOption[];
}) {
  const router = useRouter();
  const [editOpen, setEditOpen] = React.useState(false);
  const [archiveOpen, setArchiveOpen] = React.useState(false);
  const [archiving, setArchiving] = React.useState(false);
  const [selectedStage, setSelectedStage] = React.useState(deal.stage);
  const [changingStage, setChangingStage] = React.useState(false);
  async function applyStage() {
    if (selectedStage === deal.stage) return;
    setChangingStage(true);
    try {
      const response = await fetch(`/api/deals/${deal.id}/stage`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stage: selectedStage }),
      });
      const json = await response.json();
      if (!response.ok) { toast.error(json?.error?.message ?? "Could not change deal stage."); return; }
      toast.success(`Deal moved to ${getDealStageLabel(selectedStage)}.`);
      router.refresh();
    } catch { toast.error("Network error while changing deal stage."); }
    finally { setChangingStage(false); }
  }

  async function confirmArchive() {
    setArchiving(true);
    const archived = !deal.archivedAt;
    try {
      const response = await fetch(`/api/deals/${deal.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ archived }),
      });
      const json = await response.json();
      if (!response.ok) { toast.error(json?.error?.message ?? "Could not update deal."); return; }
      toast.success(archived ? "Deal archived." : "Deal restored.");
      setArchiveOpen(false);
      router.refresh();
    } catch { toast.error("Network error while updating deal."); }
    finally { setArchiving(false); }
  }

  const initialData: DealFormValues = {
    id: deal.id,
    title: deal.title,
    estimatedValue: formatDecimalInput(deal.estimatedValue),
    expectedCloseDate: deal.expectedCloseDate?.slice(0, 10) ?? "",
    stage: deal.stage,
    assignedToId: deal.assignedToId,
    leadId: deal.leadId ?? "",
    companyId: deal.companyId ?? "",
    contactId: deal.contactId ?? "",
  };

  return <div className="space-y-6">
    <Breadcrumbs items={[{ label: "Deals", href: "/deals" }, { label: deal.title }]} />
    <PageHeader title={deal.title} description={`Created ${formatDate(deal.createdAt)}`} badge={<div className="flex items-center gap-2"><DealStageBadge stage={deal.stage} />{deal.archivedAt && <Badge variant="outline">Archived</Badge>}</div>}
      actions={<>
        <Button type="button" variant="outline" size="sm" onClick={() => setEditOpen(true)}><Pencil className="h-3.5 w-3.5" />Edit deal</Button>
        <Button type="button" variant="outline" size="sm" onClick={() => setArchiveOpen(true)}>{deal.archivedAt ? <ArchiveRestore className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}{deal.archivedAt ? "Restore" : "Archive"}</Button>
      </>} />

    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <Card>
          <CardHeader><CardTitle>Opportunity overview</CardTitle><CardDescription>Value, timing, ownership, and linked CRM records.</CardDescription></CardHeader>
          <CardContent className="grid gap-5 sm:grid-cols-2">
            <div className="flex gap-3"><DollarSign className="mt-0.5 h-4 w-4 text-indigo-600" /><div><p className="text-xs text-slate-500">Estimated value</p><p className="font-semibold tabular-nums text-slate-900">{formatCurrency(deal.estimatedValue)}</p></div></div>
            <div className="flex gap-3"><CalendarDays className="mt-0.5 h-4 w-4 text-indigo-600" /><div><p className="text-xs text-slate-500">Expected close</p><p className="font-medium text-slate-900">{formatDate(deal.expectedCloseDate)}</p></div></div>
            <div className="flex gap-3"><UserRound className="mt-0.5 h-4 w-4 text-indigo-600" /><div><p className="text-xs text-slate-500">Assigned representative</p><p className="font-medium text-slate-900">{deal.assignedTo.name}</p><p className="text-xs text-slate-500">{deal.assignedTo.email}</p></div></div>
            <div className="flex gap-3"><Clock3 className="mt-0.5 h-4 w-4 text-indigo-600" /><div><p className="text-xs text-slate-500">Last updated</p><p className="font-medium text-slate-900">{formatDateTime(deal.updatedAt)}</p></div></div>
            <div className="border-t border-slate-100 pt-4 sm:col-span-2">
              <p className="mb-3 text-xs font-medium uppercase tracking-wide text-slate-500">Related records</p>
              <div className="grid gap-3 sm:grid-cols-3">
                <RelationshipLink label="Lead" href={deal.lead ? `/leads/${deal.lead.id}` : null} title={deal.lead?.fullName ?? "No linked lead"} detail={deal.lead?.email} />
                <RelationshipLink label="Company" href={deal.company ? `/companies/${deal.company.id}` : null} title={deal.company?.name ?? "No linked company"} detail={deal.company?.industry ?? undefined} />
                <RelationshipLink label="Contact" href={deal.contact ? `/contacts/${deal.contact.id}` : null} title={deal.contact?.name ?? "No linked contact"} detail={deal.contact?.email} />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Stage history</CardTitle><CardDescription>Every stage movement is recorded with its actor and timestamp.</CardDescription></CardHeader>
          <CardContent>
            {deal.stageHistory.length === 0 ? <EmptyState icon={Clock3} title="No stage history" description="Stage changes will appear here." /> : <ol className="space-y-0">
              {deal.stageHistory.map((entry, index) => <li key={entry.id} className="relative flex gap-4 pb-6 last:pb-0">
                {index < deal.stageHistory.length - 1 && <span aria-hidden="true" className="absolute left-[7px] top-4 h-full w-px bg-slate-200" />}
                <span className="relative mt-1 h-4 w-4 shrink-0 rounded-full border-2 border-indigo-500 bg-white" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">{entry.fromStage ? <><span className="text-sm text-slate-600">{getDealStageLabel(entry.fromStage)}</span><ArrowRight className="h-3.5 w-3.5 text-slate-400" /></> : <span className="text-sm text-slate-600">Deal created at</span>}<DealStageBadge stage={entry.toStage} /></div>
                  <p className="mt-1 text-xs text-slate-500">{entry.changedBy.name} · {formatDateTime(entry.changedAt)}</p>
                </div>
              </li>)}
            </ol>}
          </CardContent>
        </Card>
      </div>

      <Card className="h-fit">
        <CardHeader><CardTitle>Move deal stage</CardTitle><CardDescription>Stage changes are saved with an audit history entry.</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          <Select value={selectedStage} disabled={Boolean(deal.archivedAt) || changingStage} onValueChange={(value) => setSelectedStage(value as DealStageValue)}>
          <SelectTrigger aria-label="Select new deal stage"><SelectValue /></SelectTrigger>
            <SelectContent>{DEAL_STAGE_OPTIONS.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent>
          </Select>
          <Button className="w-full" disabled={selectedStage === deal.stage || Boolean(deal.archivedAt) || changingStage} onClick={() => void applyStage()}>{changingStage ? "Saving stage..." : "Apply stage"}</Button>
          {(deal.stage === "WON" || deal.stage === "LOST") && <p className="text-xs text-slate-500">This deal is marked {deal.stage === "WON" ? "won" : "lost"}. Moving it again will add a new history event.</p>}
        </CardContent>
      </Card>
    </div>

    <ActivityTimeline activities={deal.activities} targetType="deal" targetId={deal.id} title={`Activity history (${deal.activities.length})`} />

    <DealFormDialog open={editOpen} onOpenChange={setEditOpen} isAdmin={isAdmin} defaultOwnerId={deal.assignedToId} owners={owners} leads={leads} companies={companies} contacts={contacts} initialData={initialData} onSaved={() => router.refresh()} />
    <ConfirmDialog open={archiveOpen} onOpenChange={setArchiveOpen} title={deal.archivedAt ? `Restore ${deal.title}?` : `Archive ${deal.title}?`} description={deal.archivedAt ? "This deal will be restored to active pipeline lists." : "The deal will leave active pipeline lists while all links and stage history are preserved."} confirmLabel={deal.archivedAt ? "Restore Deal" : "Archive Deal"} variant={deal.archivedAt ? "default" : "destructive"} loading={archiving} onConfirm={confirmArchive} />
  </div>;
}

function RelationshipLink({ label, href, title, detail }: { label: string; href: string | null; title: string; detail?: string }) {
  return <div className="rounded-lg border border-slate-200 p-3">
    <p className="text-xs text-slate-500">{label}</p>
    {href ? <Link href={href} className="mt-1 block truncate text-sm font-medium text-indigo-700 hover:underline">{title}</Link> : <p className="mt-1 truncate text-sm font-medium text-slate-700">{title}</p>}
    {detail && <p className="mt-0.5 truncate text-xs text-slate-500">{detail}</p>}
  </div>;
}
