"use client";

import * as React from "react";
import Link from "next/link";
import {
  Archive,
  ArchiveRestore,
  Building2,
  Eye,
  Globe,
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
  CompanyFormDialog,
  type CompanyFormInitialValues,
} from "@/components/companies/company-form-dialog";
import { formatDate } from "@/lib/utils/format";

export interface CompanyListItem {
  id: string;
  name: string;
  website: string | null;
  industry: string | null;
  archivedAt: string | null;
  createdAt: string;
  _count: {
    contacts: number;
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

export function CompaniesDirectory({
  isAdmin,
  initialItems,
  initialPagination,
}: {
  isAdmin: boolean;
  initialItems: CompanyListItem[];
  initialPagination: PaginationMeta;
}) {
  const [companies, setCompanies] = React.useState<CompanyListItem[]>(initialItems);
  const [pagination, setPagination] =
    React.useState<PaginationMeta>(initialPagination);
  const [loading, setLoading] = React.useState(false);

  const [search, setSearch] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [sortBy, setSortBy] = React.useState("name");
  const [sortOrder, setSortOrder] = React.useState<"asc" | "desc">("asc");
  const [includeArchived, setIncludeArchived] = React.useState(false);
  const [page, setPage] = React.useState(1);

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] =
    React.useState<CompanyFormInitialValues | null>(null);
  const [archiveTarget, setArchiveTarget] =
    React.useState<CompanyListItem | null>(null);
  const [archiving, setArchiving] = React.useState(false);

  const isFirstRender = React.useRef(true);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchCompanies = React.useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pagination.pageSize || 10),
        sortBy,
        sortOrder,
      });
      if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
      if (isAdmin && includeArchived) params.set("includeArchived", "true");

      const response = await fetch(`/api/companies?${params.toString()}`);
      const json = await response.json();
      if (!response.ok) {
        toast.error(json?.error?.message ?? "Failed to load companies.");
        return;
      }
      setCompanies(json.data.companies);
      setPagination(json.meta.pagination);
    } catch {
      toast.error("Network error while loading companies.");
    } finally {
      setLoading(false);
    }
  }, [page, pagination.pageSize, sortBy, sortOrder, debouncedSearch, includeArchived, isAdmin]);

  React.useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    fetchCompanies();
  }, [fetchCompanies]);

  async function handleConfirmArchive() {
    if (!archiveTarget) return;
    setArchiving(true);
    const shouldArchive = !archiveTarget.archivedAt;
    try {
      const response = await fetch(`/api/companies/${archiveTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ archived: shouldArchive }),
      });
      const json = await response.json();
      if (!response.ok) {
        toast.error(json?.error?.message ?? "Failed to update company.");
        return;
      }
      toast.success(
        shouldArchive
          ? `${archiveTarget.name} archived.`
          : `${archiveTarget.name} restored.`
      );
      setArchiveTarget(null);
      fetchCompanies();
    } catch {
      toast.error("Network error while updating company.");
    } finally {
      setArchiving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Companies"
        description="Manage customer organizations and inspect associated contacts, leads, and deals."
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
            New Company
          </Button>
        }
      />

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search company name, industry, or website..."
              aria-label="Search companies"
              className="pl-9"
            />
          </div>

          <div className="flex items-center gap-3">
            {isAdmin && (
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
                Show archived
              </label>
            )}

            <Select
              value={`${sortBy}:${sortOrder}`}
              onValueChange={(val) => {
                const [field, order] = val.split(":");
                setSortBy(field);
                setSortOrder((order as "asc" | "desc") ?? "asc");
                setPage(1);
              }}
            >
              <SelectTrigger className="w-44" aria-label="Sort companies">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="name:asc">Name (A–Z)</SelectItem>
                <SelectItem value="name:desc">Name (Z–A)</SelectItem>
                <SelectItem value="createdAt:desc">Newest first</SelectItem>
                <SelectItem value="industry:asc">Industry (A–Z)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </Card>

      {loading && companies.length === 0 ? (
        <TableSkeleton rows={5} />
      ) : companies.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No companies found"
          description="Create a company profile to link contacts, leads, and sales opportunities."
          action={
            <Button
              size="sm"
              onClick={() => {
                setEditing(null);
                setDialogOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Create Company
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Company</TableHead>
                <TableHead>Industry</TableHead>
                <TableHead>Contacts</TableHead>
                <TableHead>Leads</TableHead>
                <TableHead>Deals</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {companies.map((company) => (
                <TableRow
                  key={company.id}
                  className={company.archivedAt ? "bg-slate-50/80 opacity-75" : ""}
                >
                  <TableCell>
                    <div>
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/companies/${company.id}`}
                          className="font-medium text-slate-900 hover:text-indigo-600 hover:underline"
                        >
                          {company.name}
                        </Link>
                        {company.archivedAt && (
                          <Badge variant="outline">Archived</Badge>
                        )}
                      </div>
                      {company.website && (
                        <a
                          href={company.website}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-500 hover:text-indigo-600"
                        >
                          <Globe className="h-3 w-3" />
                          {company.website.replace(/^https?:\/\//, "")}
                        </a>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-slate-600">
                    {company.industry ?? "—"}
                  </TableCell>
                  <TableCell className="tabular-nums text-xs">
                    {company._count.contacts}
                  </TableCell>
                  <TableCell className="tabular-nums text-xs">
                    {company._count.leads}
                  </TableCell>
                  <TableCell className="tabular-nums text-xs">
                    {company._count.deals}
                  </TableCell>
                  <TableCell className="text-xs text-slate-500">
                    {formatDate(company.createdAt)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button asChild variant="ghost" size="icon" title="View company">
                        <Link
                          href={`/companies/${company.id}`}
                          aria-label={`View ${company.name}`}
                        >
                          <Eye className="h-4 w-4 text-slate-500" />
                        </Link>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        title="Edit company"
                        aria-label={`Edit ${company.name}`}
                        onClick={() => {
                          setEditing({
                            id: company.id,
                            name: company.name,
                            website: company.website ?? "",
                            industry: company.industry ?? "",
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
                          title={company.archivedAt ? "Restore" : "Archive"}
                          onClick={() => setArchiveTarget(company)}
                        >
                          {company.archivedAt ? (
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

      <CompanyFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        initialData={editing}
        onSaved={fetchCompanies}
      />

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onOpenChange={(open) => {
          if (!open) setArchiveTarget(null);
        }}
        title={
          archiveTarget?.archivedAt
            ? `Restore ${archiveTarget.name}?`
            : `Archive ${archiveTarget?.name ?? "company"}?`
        }
        description={
          archiveTarget?.archivedAt
            ? "This company will reappear in active selections."
            : "Archiving hides this company from active directories while keeping linked records intact."
        }
        confirmLabel={archiveTarget?.archivedAt ? "Restore" : "Archive"}
        variant={archiveTarget?.archivedAt ? "default" : "destructive"}
        loading={archiving}
        onConfirm={handleConfirmArchive}
      />
    </div>
  );
}
