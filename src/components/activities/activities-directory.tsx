"use client";

import * as React from "react";
import Link from "next/link";
import { Activity, CalendarClock, Search } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { PaginationBar } from "@/components/shared/pagination-bar";
import type { ActivityItem } from "@/components/activities/activity-timeline";
import { formatDateTime } from "@/lib/utils/format";

interface ActivityRecord extends ActivityItem {
  lead: { id: string; fullName: string } | null;
  contact: { id: string; name: string } | null;
  deal: { id: string; title: string } | null;
}
interface PaginationMeta { page: number; pageSize: number; total: number; totalPages: number }

export function ActivitiesDirectory({ initialItems, initialPagination }: { initialItems: ActivityRecord[]; initialPagination: PaginationMeta }) {
  const [items, setItems] = React.useState(initialItems);
  const [pagination, setPagination] = React.useState(initialPagination);
  const [loading, setLoading] = React.useState(false);
  const [page, setPage] = React.useState(1);
  const firstRender = React.useRef(true);
  const fetchItems = React.useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/activities?page=${page}&pageSize=${pagination.pageSize || 10}`);
      const json = await response.json();
      if (!response.ok) { toast.error(json?.error?.message ?? "Could not load activities."); return; }
      setItems(json.data.activities);
      setPagination(json.meta.pagination);
    } catch { toast.error("Network error while loading activities."); }
    finally { setLoading(false); }
  }, [page, pagination.pageSize]);
  React.useEffect(() => { if (firstRender.current) { firstRender.current = false; return; } void fetchItems(); }, [fetchItems]);

  return <div className="space-y-6">
    <PageHeader title="Activity Log" description="Review the latest notes, calls, emails, and meetings across records you can access." badge={<Badge variant="indigo">{pagination.total} activities</Badge>} />
    <Card className="overflow-hidden">
      {loading ? <div className="space-y-4 p-5">{Array.from({ length: 5 }).map((_, index) => <div key={index} className="flex gap-3"><Skeleton className="h-9 w-9 rounded-full" /><div className="flex-1 space-y-2"><Skeleton className="h-4 w-48" /><Skeleton className="h-12 w-full" /></div></div>)}</div> : items.length === 0 ? <EmptyState icon={Search} title="No activity recorded" description="Add notes from a lead, contact, or deal detail page to build a shared timeline." /> : <ol className="divide-y divide-slate-100">
        {items.map((item) => {
          const target = item.lead ? { label: item.lead.fullName, href: `/leads/${item.lead.id}` } : item.contact ? { label: item.contact.name, href: `/contacts/${item.contact.id}` } : item.deal ? { label: item.deal.title, href: `/deals/${item.deal.id}` } : null;
          return <li key={item.id} className="flex gap-4 p-5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600"><Activity className="h-4 w-4" /></div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2"><Badge variant="outline">{item.type.replaceAll("_", " ")}</Badge><span className="text-xs text-slate-500">{item.createdBy.name}</span><span className="ml-auto flex items-center gap-1 text-xs text-slate-400"><CalendarClock className="h-3.5 w-3.5" />{formatDateTime(item.createdAt)}</span></div>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{item.content}</p>
              {target && <Link href={target.href} className="mt-2 inline-block text-xs font-medium text-indigo-700 hover:underline">{target.label}</Link>}
            </div>
          </li>;
        })}
      </ol>}
      <PaginationBar page={pagination.page} pageSize={pagination.pageSize} total={pagination.total} totalPages={pagination.totalPages} disabled={loading} onPageChange={setPage} />
    </Card>
  </div>;
}
