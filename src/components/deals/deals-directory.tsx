"use client";

import * as React from "react";
import Link from "next/link";
import { Archive, ArchiveRestore, ArrowUpDown, Eye, Pencil, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/shared/page-header";
import { PaginationBar } from "@/components/shared/pagination-bar";
import { DealFormDialog, type DealFormValues, type DealOption, type DealStageValue } from "@/components/deals/deal-form-dialog";
import { DealStageBadge } from "@/components/shared/status-badge";
import { formatCurrency, formatDate, formatDecimalInput, type DecimalValue } from "@/lib/utils/format";
import { DEAL_STAGE_OPTIONS } from "@/lib/utils/deal-stages";

export interface DealListItem {
  id: string;
  title: string;
  estimatedValue: DecimalValue;
  expectedCloseDate: string | null;
  stage: DealStageValue;
  archivedAt: string | null;
  createdAt: string;
  assignedTo: { id: string; name: string; email: string };
  lead: { id: string; fullName: string; email: string; status: string } | null;
  company: { id: string; name: string } | null;
  contact: { id: string; name: string; email: string } | null;
}

interface PaginationMeta { page: number; pageSize: number; total: number; totalPages: number }

export function DealsDirectory({
  isAdmin, currentUserId, initialItems, initialPagination, initialSearch, owners, leads, companies, contacts,
}: {
  isAdmin: boolean;
  currentUserId: string;
  initialItems: DealListItem[];
  initialPagination: PaginationMeta;
  initialSearch: string;
  owners: DealOption[];
  leads: DealOption[];
  companies: DealOption[];
  contacts: DealOption[];
}) {
  const [deals, setDeals] = React.useState(initialItems);
  const [pagination, setPagination] = React.useState(initialPagination);
  const [loading, setLoading] = React.useState(false);
  const [search, setSearch] = React.useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = React.useState(initialSearch);
  const [stage, setStage] = React.useState("ALL");
  const [ownerId, setOwnerId] = React.useState("ALL");
  const [sortBy, setSortBy] = React.useState("createdAt");
  const [sortOrder, setSortOrder] = React.useState<"asc" | "desc">("desc");
  const [includeArchived, setIncludeArchived] = React.useState(false);
  const [page, setPage] = React.useState(1);
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<DealFormValues | null>(null);
  const [archiveTarget, setArchiveTarget] = React.useState<DealListItem | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [archiving, setArchiving] = React.useState(false);
  const firstRender = React.useRef(true);

  React.useEffect(() => {
    const timer = setTimeout(() => { setDebouncedSearch(search); setPage(1); }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchDeals = React.useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: String(pagination.pageSize || 10), sortBy, sortOrder });
      if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
      if (stage !== "ALL") params.set("stage", stage);
      if (isAdmin && ownerId !== "ALL") params.set("ownerId", ownerId);
      if (isAdmin && includeArchived) params.set("includeArchived", "true");
      const response = await fetch(`/api/deals?${params.toString()}`);
      const json = await response.json();
      if (!response.ok) { toast.error(json?.error?.message ?? "Failed to load deals."); return; }
      setDeals(json.data.deals);
      setPagination(json.meta.pagination);
    } catch { toast.error("Network error while loading deals."); }
    finally { setLoading(false); }
  }, [page, pagination.pageSize, sortBy, sortOrder, debouncedSearch, stage, ownerId, includeArchived, isAdmin]);

  React.useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    void fetchDeals();
  }, [fetchDeals]);

  async function changeStage(deal: DealListItem, nextStage: string) {
    if (nextStage === deal.stage) return;
    setBusyId(deal.id);
    try {
      const response = await fetch(`/api/deals/${deal.id}/stage`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stage: nextStage }),
      });
      const json = await response.json();
      if (!response.ok) { toast.error(json?.error?.message ?? "Could not move deal."); return; }
      toast.success(`Moved to ${DEAL_STAGE_OPTIONS.find((item) => item.value === nextStage)?.label ?? nextStage}.`);
      await fetchDeals();
    } catch { toast.error("Network error while changing deal stage."); }
    finally { setBusyId(null); }
  }

  async function confirmArchive() {
    if (!archiveTarget) return;
    const archived = !archiveTarget.archivedAt;
    setArchiving(true);
    try {
      const response = await fetch(`/api/deals/${archiveTarget.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ archived }),
      });
      const json = await response.json();
      if (!response.ok) { toast.error(json?.error?.message ?? "Could not update archive state."); return; }
      toast.success(archived ? "Deal archived." : "Deal restored.");
      setArchiveTarget(null);
      await fetchDeals();
    } catch { toast.error("Network error while archiving deal."); }
    finally { setArchiving(false); }
  }

  return <div className="space-y-6">
    <PageHeader title="Deals & Pipeline" description="Track opportunity value, ownership, and progress through the sales pipeline."
      badge={<Badge variant="indigo" className="tabular-nums">{pagination.total} deals</Badge>}
      actions={<Button size="sm" onClick={() => { setEditing(null); setFormOpen(true); }}><Plus className="h-4 w-4" />New Deal</Button>} />

    <Card className="p-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <div className="relative sm:col-span-2 xl:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input type="search" aria-label="Search deals" placeholder="Search title, company, lead..." value={search} onChange={(event) => setSearch(event.target.value)} className="pl-9" />
        </div>
        <Select value={stage} onValueChange={(value) => { setStage(value); setPage(1); }}>
          <SelectTrigger aria-label="Filter by deal stage"><SelectValue placeholder="All stages" /></SelectTrigger>
          <SelectContent><SelectItem value="ALL">All stages</SelectItem>{DEAL_STAGE_OPTIONS.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent>
        </Select>
        {isAdmin && <Select value={ownerId} onValueChange={(value) => { setOwnerId(value); setPage(1); }}>
          <SelectTrigger aria-label="Filter by owner"><SelectValue placeholder="All owners" /></SelectTrigger>
          <SelectContent><SelectItem value="ALL">All owners</SelectItem>{owners.map((item) => <SelectItem key={item.id} value={item.id}>{item.label}</SelectItem>)}</SelectContent>
        </Select>}
        <Select value={`${sortBy}:${sortOrder}`} onValueChange={(value) => { const [field, direction] = value.split(":"); setSortBy(field); setSortOrder(direction as "asc" | "desc"); }}>
          <SelectTrigger aria-label="Sort deals"><ArrowUpDown className="mr-2 h-3.5 w-3.5" /><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="createdAt:desc">Newest first</SelectItem><SelectItem value="createdAt:asc">Oldest first</SelectItem>
            <SelectItem value="title:asc">Title A to Z</SelectItem><SelectItem value="title:desc">Title Z to A</SelectItem>
            <SelectItem value="estimatedValue:desc">Highest value</SelectItem><SelectItem value="estimatedValue:asc">Lowest value</SelectItem>
            <SelectItem value="expectedCloseDate:asc">Close date earliest</SelectItem><SelectItem value="expectedCloseDate:desc">Close date latest</SelectItem>
          </SelectContent>
        </Select>
        {isAdmin && <label className="flex items-center gap-2 text-xs text-slate-600 sm:col-span-2 xl:col-span-5">
          <input type="checkbox" checked={includeArchived} onChange={(event) => { setIncludeArchived(event.target.checked); setPage(1); }} className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600" />Show archived deals
        </label>}
      </div>
    </Card>

    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader><TableRow>
            <TableHead>Deal</TableHead><TableHead>Value</TableHead><TableHead>Stage</TableHead><TableHead>Owner</TableHead><TableHead>Company</TableHead><TableHead>Expected close</TableHead><TableHead className="text-right">Actions</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {loading ? Array.from({ length: 5 }).map((_, index) => <TableRow key={`loading-${index}`}>{Array.from({ length: 7 }).map((__, cell) => <TableCell key={cell}><Skeleton className="h-5 w-full max-w-36" /></TableCell>)}</TableRow>) : deals.length === 0 ? <TableRow><TableCell colSpan={7} className="p-0"><EmptyState icon={Search} title="No deals found" description="Try another search or create a new opportunity." action={<Button size="sm" onClick={() => { setEditing(null); setFormOpen(true); }}><Plus className="h-4 w-4" />Create deal</Button>} /></TableCell></TableRow> : deals.map((deal) => <TableRow key={deal.id}>
              <TableCell className="min-w-52">
                <Link href={`/deals/${deal.id}`} className="font-medium text-slate-900 hover:text-indigo-700">{deal.title}</Link>
                <p className="mt-0.5 text-xs text-slate-500">{deal.lead?.fullName ?? deal.contact?.name ?? "Opportunity"}</p>
                {deal.archivedAt && <Badge className="mt-1" variant="outline">Archived</Badge>}
              </TableCell>
              <TableCell className="font-medium tabular-nums">{formatCurrency(deal.estimatedValue)}</TableCell>
              <TableCell><div className="flex min-w-40 flex-col gap-1.5"><DealStageBadge stage={deal.stage} />
                <Select value={deal.stage} disabled={busyId === deal.id || Boolean(deal.archivedAt)} onValueChange={(value) => void changeStage(deal, value)}>
                  <SelectTrigger aria-label={`Change stage for ${deal.title}`} className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>{DEAL_STAGE_OPTIONS.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent>
                </Select>
              </div></TableCell>
              <TableCell className="whitespace-nowrap">{deal.assignedTo.name}</TableCell>
              <TableCell className="whitespace-nowrap">{deal.company?.name ?? "—"}</TableCell>
              <TableCell className="whitespace-nowrap">{formatDate(deal.expectedCloseDate)}</TableCell>
              <TableCell><div className="flex justify-end gap-1">
                <Button asChild variant="ghost" size="icon" aria-label="View deal"><Link href={`/deals/${deal.id}`}><Eye className="h-4 w-4" /></Link></Button>
                <Button type="button" variant="ghost" size="icon" aria-label="Edit deal" onClick={() => { setEditing({ id: deal.id, title: deal.title, estimatedValue: formatDecimalInput(deal.estimatedValue), expectedCloseDate: deal.expectedCloseDate?.slice(0, 10) ?? "", stage: deal.stage, assignedToId: deal.assignedTo.id, leadId: deal.lead?.id ?? "", companyId: deal.company?.id ?? "", contactId: deal.contact?.id ?? "" }); setFormOpen(true); }}><Pencil className="h-4 w-4" /></Button>
                <Button type="button" variant="ghost" size="icon" aria-label={deal.archivedAt ? "Restore deal" : "Archive deal"} onClick={() => setArchiveTarget(deal)}>{deal.archivedAt ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}</Button>
              </div></TableCell>
            </TableRow>)}
          </TableBody>
        </Table>
      </div>
      <PaginationBar page={pagination.page} pageSize={pagination.pageSize} total={pagination.total} totalPages={pagination.totalPages} disabled={loading} onPageChange={setPage} />
    </Card>

    <DealFormDialog open={formOpen} onOpenChange={setFormOpen} isAdmin={isAdmin} defaultOwnerId={currentUserId} owners={owners} leads={leads} companies={companies} contacts={contacts} initialData={editing} onSaved={() => void fetchDeals()} />
    <ConfirmDialog open={Boolean(archiveTarget)} onOpenChange={(open) => { if (!open) setArchiveTarget(null); }} title={archiveTarget?.archivedAt ? `Restore ${archiveTarget.title}?` : `Archive ${archiveTarget?.title}?`} description={archiveTarget?.archivedAt ? "This deal will return to active pipeline lists." : "This deal will be removed from active lists while its stage history and related records are preserved."} confirmLabel={archiveTarget?.archivedAt ? "Restore Deal" : "Archive Deal"} variant={archiveTarget?.archivedAt ? "default" : "destructive"} loading={archiving} onConfirm={confirmArchive} />
  </div>;
}
