"use client";

import * as React from "react";
import Link from "next/link";
import {
  Archive,
  ArchiveRestore,
  Eye,
  Pencil,
  Plus,
  Search,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/page-header";
import {
  LeadStatusBadge,
  PriorityBadge,
} from "@/components/shared/status-badge";
import { PaginationBar } from "@/components/shared/pagination-bar";
import { EmptyState } from "@/components/shared/empty-state";
import { TableSkeleton } from "@/components/shared/loading-skeletons";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import {
  LeadFormDialog,
  type LeadFormInitialValues,
  type SelectOption,
} from "@/components/leads/lead-form-dialog";
import { formatDate, getInitials } from "@/lib/utils/format";

export interface LeadListItem {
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
  company: { id: string; name: string } | null;
  contact: { id: string; name: string; email: string } | null;
}

interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

const SOURCE_LABELS: Record<LeadListItem["source"], string> = {
  WEBSITE: "Website",
  REFERRAL: "Referral",
  SOCIAL_MEDIA: "Social Media",
  OTHER: "Other",
};

interface LeadsDirectoryProps {
  isAdmin: boolean;
  initialSearch?: string;
  initialItems: LeadListItem[];
  initialPagination: PaginationMeta;
  owners: SelectOption[];
  companies: SelectOption[];
  contacts: SelectOption[];
}

export function LeadsDirectory({
  isAdmin,
  initialSearch = "",
  initialItems,
  initialPagination,
  owners,
  companies,
  contacts,
}: LeadsDirectoryProps) {
  const [leads, setLeads] = React.useState<LeadListItem[]>(initialItems);
  const [pagination, setPagination] =
    React.useState<PaginationMeta>(initialPagination);
  const [loading, setLoading] = React.useState(false);

  const [search, setSearch] = React.useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = React.useState(initialSearch);
  const [status, setStatus] = React.useState("ALL");
  const [source, setSource] = React.useState("ALL");
  const [ownerId, setOwnerId] = React.useState("ALL");
  const [sortBy, setSortBy] = React.useState("createdAt");
  const [sortOrder, setSortOrder] = React.useState<"asc" | "desc">("desc");
  const [includeArchived, setIncludeArchived] = React.useState(false);
  const [page, setPage] = React.useState(1);

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingLead, setEditingLead] =
    React.useState<LeadFormInitialValues | null>(null);
  const [archiveTarget, setArchiveTarget] =
    React.useState<LeadListItem | null>(null);
  const [archiving, setArchiving] = React.useState(false);

  const isFirstRender = React.useRef(true);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchLeads = React.useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pagination.pageSize || 10),
        sortBy,
        sortOrder,
      });
      if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
      if (status !== "ALL") params.set("status", status);
      if (source !== "ALL") params.set("source", source);
      if (isAdmin && ownerId !== "ALL") params.set("ownerId", ownerId);
      if (isAdmin && includeArchived) params.set("includeArchived", "true");

      const response = await fetch(`/api/leads?${params.toString()}`);
      const json = await response.json();
      if (!response.ok) {
        toast.error(json?.error?.message ?? "Failed to load leads.");
        return;
      }
      setLeads(json.data.leads);
      setPagination(json.meta.pagination);
    } catch {
      toast.error("Network error while loading leads.");
    } finally {
      setLoading(false);
    }
  }, [
    page,
    pagination.pageSize,
    sortBy,
    sortOrder,
    debouncedSearch,
    status,
    source,
    ownerId,
    includeArchived,
    isAdmin,
  ]);

  React.useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    fetchLeads();
  }, [fetchLeads]);

  function openCreateDialog() {
    setEditingLead(null);
    setDialogOpen(true);
  }

  function openEditDialog(lead: LeadListItem) {
    setEditingLead({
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
    });
    setDialogOpen(true);
  }

  async function handleConfirmArchive() {
    if (!archiveTarget) return;
    setArchiving(true);
    const shouldArchive = !archiveTarget.archivedAt;

    try {
      const response = await fetch(`/api/leads/${archiveTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ archived: shouldArchive }),
      });
      const json = await response.json();
      if (!response.ok) {
        toast.error(json?.error?.message ?? "Failed to update archive state.");
        return;
      }
      toast.success(
        shouldArchive
          ? `${archiveTarget.fullName} archived.`
          : `${archiveTarget.fullName} restored.`
      );
      setArchiveTarget(null);
      fetchLeads();
    } catch {
      toast.error("Network error while updating lead.");
    } finally {
      setArchiving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leads"
        description={
          isAdmin
            ? "Manage, qualify, and assign inbound and outbound leads across your sales team."
            : "Manage and qualify the leads assigned to your seat."
        }
        badge={
          <Badge variant="indigo" className="tabular-nums">
            {pagination.total} total
          </Badge>
        }
        actions={
          <Button size="sm" onClick={openCreateDialog}>
            <Plus className="h-4 w-4" />
            New Lead
          </Button>
        }
      />

      {/* Filter & Search Bar */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search lead name or email..."
              aria-label="Search leads"
              className="pl-9"
            />
          </div>

          <Select
            value={status}
            onValueChange={(val) => {
              setStatus(val);
              setPage(1);
            }}
          >
            <SelectTrigger aria-label="Filter by status">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Statuses</SelectItem>
              <SelectItem value="NEW">New</SelectItem>
              <SelectItem value="CONTACTED">Contacted</SelectItem>
              <SelectItem value="QUALIFIED">Qualified</SelectItem>
              <SelectItem value="CONVERTED">Converted</SelectItem>
              <SelectItem value="LOST">Lost</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={source}
            onValueChange={(val) => {
              setSource(val);
              setPage(1);
            }}
          >
            <SelectTrigger aria-label="Filter by source">
              <SelectValue placeholder="All sources" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Sources</SelectItem>
              <SelectItem value="WEBSITE">Website</SelectItem>
              <SelectItem value="REFERRAL">Referral</SelectItem>
              <SelectItem value="SOCIAL_MEDIA">Social Media</SelectItem>
              <SelectItem value="OTHER">Other</SelectItem>
            </SelectContent>
          </Select>

          {isAdmin ? (
            <Select
              value={ownerId}
              onValueChange={(val) => {
                setOwnerId(val);
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Filter by owner">
                <SelectValue placeholder="All owners" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Owners</SelectItem>
                <SelectItem value="unassigned">Unassigned</SelectItem>
                {owners.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <div />
          )}

          <Select
            value={`${sortBy}:${sortOrder}`}
            onValueChange={(val) => {
              const [field, order] = val.split(":");
              setSortBy(field);
              setSortOrder((order as "asc" | "desc") ?? "desc");
              setPage(1);
            }}
          >
            <SelectTrigger aria-label="Sort leads">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="createdAt:desc">Newest first</SelectItem>
              <SelectItem value="createdAt:asc">Oldest first</SelectItem>
              <SelectItem value="fullName:asc">Name (A–Z)</SelectItem>
              <SelectItem value="fullName:desc">Name (Z–A)</SelectItem>
              <SelectItem value="priority:desc">Priority</SelectItem>
              <SelectItem value="status:asc">Status</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {isAdmin && (
          <div className="mt-3 flex items-center justify-end">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={includeArchived}
                onChange={(e) => {
                  setIncludeArchived(e.target.checked);
                  setPage(1);
                }}
                className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              Show archived leads
            </label>
          </div>
        )}
      </Card>

      {/* Table or States */}
      {loading && leads.length === 0 ? (
        <TableSkeleton rows={6} />
      ) : leads.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No matching leads found"
          description="Adjust your search or filters, or create a new lead to start tracking sales opportunities."
          action={
            <Button size="sm" onClick={openCreateDialog}>
              <Plus className="h-4 w-4" />
              Create Lead
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Lead</TableHead>
                <TableHead>Company</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {leads.map((lead) => (
                <TableRow
                  key={lead.id}
                  className={lead.archivedAt ? "bg-slate-50/80 opacity-75" : ""}
                >
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-100">
                        {getInitials(lead.fullName)}
                      </div>
                      <div className="min-w-0">
                        <Link
                          href={`/leads/${lead.id}`}
                          className="font-medium text-slate-900 hover:text-indigo-600 hover:underline"
                        >
                          {lead.fullName}
                        </Link>
                        <p className="truncate text-xs text-slate-500">
                          {lead.email}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    {lead.company ? (
                      <Link
                        href={`/companies/${lead.company.id}`}
                        className="text-xs font-medium text-slate-700 hover:text-indigo-600 hover:underline"
                      >
                        {lead.company.name}
                      </Link>
                    ) : (
                      <span className="text-xs text-slate-500">
                        {lead.companyName ?? "—"}
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      <LeadStatusBadge status={lead.status} />
                      {lead.archivedAt && (
                        <Badge variant="outline">Archived</Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <PriorityBadge priority={lead.priority} />
                  </TableCell>
                  <TableCell className="text-xs text-slate-600">
                    {SOURCE_LABELS[lead.source]}
                  </TableCell>
                  <TableCell className="text-xs text-slate-600">
                    {lead.assignedTo?.name ?? (
                      <span className="text-slate-400">Unassigned</span>
                    )}
                  </TableCell>
                  <TableCell className="text-xs text-slate-500">
                    {formatDate(lead.createdAt)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button asChild variant="ghost" size="icon" title="View details">
                        <Link href={`/leads/${lead.id}`} aria-label={`View ${lead.fullName}`}>
                          <Eye className="h-4 w-4 text-slate-500" />
                        </Link>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        title="Edit lead"
                        aria-label={`Edit ${lead.fullName}`}
                        onClick={() => openEditDialog(lead)}
                      >
                        <Pencil className="h-4 w-4 text-slate-500" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        title={lead.archivedAt ? "Restore lead" : "Archive lead"}
                        aria-label={
                          lead.archivedAt
                            ? `Restore ${lead.fullName}`
                            : `Archive ${lead.fullName}`
                        }
                        onClick={() => setArchiveTarget(lead)}
                      >
                        {lead.archivedAt ? (
                          <ArchiveRestore className="h-4 w-4 text-emerald-600" />
                        ) : (
                          <Archive className="h-4 w-4 text-slate-500" />
                        )}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <PaginationBar
            page={pagination.page}
            pageSize={pagination.pageSize}
            total={pagination.total}
            totalPages={pagination.totalPages}
            onPageChange={setPage}
            disabled={loading}
          />
        </Card>
      )}

      <LeadFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        isAdmin={isAdmin}
        owners={owners}
        companies={companies}
        contacts={contacts}
        initialData={editingLead}
        onSaved={fetchLeads}
      />

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onOpenChange={(open) => {
          if (!open) setArchiveTarget(null);
        }}
        title={
          archiveTarget?.archivedAt
            ? `Restore ${archiveTarget.fullName}?`
            : `Archive ${archiveTarget?.fullName ?? "lead"}?`
        }
        description={
          archiveTarget?.archivedAt
            ? "This lead will reappear in active pipeline filters."
            : "Archiving hides this lead from active lists while preserving linked deals, tasks, and activity history."
        }
        confirmLabel={archiveTarget?.archivedAt ? "Restore Lead" : "Archive Lead"}
        variant={archiveTarget?.archivedAt ? "default" : "destructive"}
        loading={archiving}
        onConfirm={handleConfirmArchive}
      />
    </div>
  );
}
