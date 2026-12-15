"use client";

import * as React from "react";
import Link from "next/link";
import {
  Archive,
  ArchiveRestore,
  Contact2,
  Eye,
  Pencil,
  Plus,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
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
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { TableSkeleton } from "@/components/shared/loading-skeletons";
import { PageHeader } from "@/components/shared/page-header";
import { PaginationBar } from "@/components/shared/pagination-bar";
import {
  ContactFormDialog,
  type ContactFormInitialValues,
} from "@/components/contacts/contact-form-dialog";
import type { SelectOption } from "@/components/leads/lead-form-dialog";
import { formatDate, getInitials } from "@/lib/utils/format";

export interface ContactListItem {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  companyId: string | null;
  archivedAt: string | null;
  createdAt: string;
  company: { id: string; name: string; industry: string | null } | null;
  _count: {
    leads: number;
    deals: number;
  };
}

interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export function ContactsDirectory({
  isAdmin,
  initialItems,
  initialPagination,
  companies,
}: {
  isAdmin: boolean;
  initialItems: ContactListItem[];
  initialPagination: PaginationMeta;
  companies: SelectOption[];
}) {
  const [contacts, setContacts] = React.useState<ContactListItem[]>(initialItems);
  const [pagination, setPagination] =
    React.useState<PaginationMeta>(initialPagination);
  const [loading, setLoading] = React.useState(false);

  const [search, setSearch] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [companyId, setCompanyId] = React.useState("ALL");
  const [sortBy, setSortBy] = React.useState("createdAt");
  const [sortOrder, setSortOrder] = React.useState<"asc" | "desc">("desc");
  const [includeArchived, setIncludeArchived] = React.useState(false);
  const [page, setPage] = React.useState(1);

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] =
    React.useState<ContactFormInitialValues | null>(null);
  const [archiveTarget, setArchiveTarget] =
    React.useState<ContactListItem | null>(null);
  const [archiving, setArchiving] = React.useState(false);

  const isFirstRender = React.useRef(true);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchContacts = React.useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pagination.pageSize || 10),
        sortBy,
        sortOrder,
      });
      if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
      if (companyId !== "ALL") params.set("companyId", companyId);
      if (isAdmin && includeArchived) params.set("includeArchived", "true");

      const response = await fetch(`/api/contacts?${params.toString()}`);
      const json = await response.json();
      if (!response.ok) {
        toast.error(json?.error?.message ?? "Failed to load contacts.");
        return;
      }
      setContacts(json.data.contacts);
      setPagination(json.meta.pagination);
    } catch {
      toast.error("Network error while loading contacts.");
    } finally {
      setLoading(false);
    }
  }, [
    page,
    pagination.pageSize,
    sortBy,
    sortOrder,
    debouncedSearch,
    companyId,
    includeArchived,
    isAdmin,
  ]);

  React.useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    fetchContacts();
  }, [fetchContacts]);

  async function handleConfirmArchive() {
    if (!archiveTarget) return;
    setArchiving(true);
    const shouldArchive = !archiveTarget.archivedAt;
    try {
      const response = await fetch(`/api/contacts/${archiveTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ archived: shouldArchive }),
      });
      const json = await response.json();
      if (!response.ok) {
        toast.error(json?.error?.message ?? "Failed to update contact.");
        return;
      }
      toast.success(
        shouldArchive
          ? `${archiveTarget.name} archived.`
          : `${archiveTarget.name} restored.`
      );
      setArchiveTarget(null);
      fetchContacts();
    } catch {
      toast.error("Network error while updating contact.");
    } finally {
      setArchiving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Contacts"
        description="Manage customer decision-makers and their company, lead, and deal relationships."
        badge={
          <Badge variant="indigo" className="tabular-nums">
            {pagination.total} total
          </Badge>
        }
        actions={
          <Button
            size="sm"
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            New Contact
          </Button>
        }
      />

      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search contact name, email, or phone..."
              aria-label="Search contacts"
              className="pl-9"
            />
          </div>

          <Select
            value={companyId}
            onValueChange={(val) => {
              setCompanyId(val);
              setPage(1);
            }}
          >
            <SelectTrigger aria-label="Filter by company">
              <SelectValue placeholder="All companies" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Companies</SelectItem>
              {companies.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={`${sortBy}:${sortOrder}`}
            onValueChange={(val) => {
              const [field, order] = val.split(":");
              setSortBy(field);
              setSortOrder((order as "asc" | "desc") ?? "desc");
              setPage(1);
            }}
          >
            <SelectTrigger aria-label="Sort contacts">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="createdAt:desc">Newest first</SelectItem>
              <SelectItem value="name:asc">Name (A–Z)</SelectItem>
              <SelectItem value="name:desc">Name (Z–A)</SelectItem>
              <SelectItem value="email:asc">Email (A–Z)</SelectItem>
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
              Show archived contacts
            </label>
          </div>
        )}
      </Card>

      {loading && contacts.length === 0 ? (
        <TableSkeleton rows={5} />
      ) : contacts.length === 0 ? (
        <EmptyState
          icon={Contact2}
          title="No contacts found"
          description="Add a customer contact and link them to their organization."
          action={
            <Button
              size="sm"
              onClick={() => {
                setEditing(null);
                setDialogOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Create Contact
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Contact</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Company</TableHead>
                <TableHead>Leads</TableHead>
                <TableHead>Deals</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {contacts.map((contact) => (
                <TableRow
                  key={contact.id}
                  className={contact.archivedAt ? "bg-slate-50/80 opacity-75" : ""}
                >
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700">
                        {getInitials(contact.name)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/contacts/${contact.id}`}
                            className="font-medium text-slate-900 hover:text-indigo-600 hover:underline"
                          >
                            {contact.name}
                          </Link>
                          {contact.archivedAt && (
                            <Badge variant="outline">Archived</Badge>
                          )}
                        </div>
                        <p className="truncate text-xs text-slate-500">
                          {contact.email}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-slate-600">
                    {contact.phone ?? "—"}
                  </TableCell>
                  <TableCell>
                    {contact.company ? (
                      <Link
                        href={`/companies/${contact.company.id}`}
                        className="text-xs font-medium text-indigo-600 hover:underline"
                      >
                        {contact.company.name}
                      </Link>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </TableCell>
                  <TableCell className="tabular-nums text-xs">
                    {contact._count.leads}
                  </TableCell>
                  <TableCell className="tabular-nums text-xs">
                    {contact._count.deals}
                  </TableCell>
                  <TableCell className="text-xs text-slate-500">
                    {formatDate(contact.createdAt)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button asChild variant="ghost" size="icon" title="View contact">
                        <Link
                          href={`/contacts/${contact.id}`}
                          aria-label={`View ${contact.name}`}
                        >
                          <Eye className="h-4 w-4 text-slate-500" />
                        </Link>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        title="Edit contact"
                        aria-label={`Edit ${contact.name}`}
                        onClick={() => {
                          setEditing({
                            id: contact.id,
                            name: contact.name,
                            email: contact.email,
                            phone: contact.phone ?? "",
                            companyId: contact.companyId ?? "",
                          });
                          setDialogOpen(true);
                        }}
                      >
                        <Pencil className="h-4 w-4 text-slate-500" />
                      </Button>
                      {isAdmin && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          title={contact.archivedAt ? "Restore" : "Archive"}
                          onClick={() => setArchiveTarget(contact)}
                        >
                          {contact.archivedAt ? (
                            <ArchiveRestore className="h-4 w-4 text-emerald-600" />
                          ) : (
                            <Archive className="h-4 w-4 text-slate-500" />
                          )}
                        </Button>
                      )}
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

      <ContactFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        companies={companies}
        initialData={editing}
        onSaved={fetchContacts}
      />

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onOpenChange={(open) => {
          if (!open) setArchiveTarget(null);
        }}
        title={
          archiveTarget?.archivedAt
            ? `Restore ${archiveTarget.name}?`
            : `Archive ${archiveTarget?.name ?? "contact"}?`
        }
        description={
          archiveTarget?.archivedAt
            ? "This contact will reappear in active selections."
            : "Archiving hides this contact while preserving linked leads and deals."
        }
        confirmLabel={archiveTarget?.archivedAt ? "Restore" : "Archive"}
        variant={archiveTarget?.archivedAt ? "default" : "destructive"}
        loading={archiving}
        onConfirm={handleConfirmArchive}
      />
    </div>
  );
}
