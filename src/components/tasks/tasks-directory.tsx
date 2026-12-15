"use client";

import * as React from "react";
import Link from "next/link";
import { CalendarClock, CircleAlert, ClipboardList, Eye, Pencil, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TaskStatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { PaginationBar } from "@/components/shared/pagination-bar";
import { Skeleton } from "@/components/ui/skeleton";
import { TaskFormDialog, type TaskFormData, type TaskOption } from "@/components/tasks/task-form-dialog";
import { formatCalendarDate } from "@/lib/utils/format";

export interface TaskListItem {
  id: string; title: string; description: string | null; dueDate: string; status: "PENDING" | "COMPLETED" | "CANCELLED";
  assignedToId: string; completedAt: string | null; createdAt: string; updatedAt: string;
  assignedTo: { id: string; name: string; email: string };
  lead: { id: string; fullName: string; email: string } | null;
  contact: { id: string; name: string; email: string } | null;
  deal: { id: string; title: string; stage: string } | null;
}
interface PaginationMeta { page: number; pageSize: number; total: number; totalPages: number }
interface TaskSummary { overdue: number; upcoming: number; now: string }

export function TasksDirectory({ isAdmin, currentUserId, initialItems, initialPagination, initialSummary, initialSearch, owners, leads, contacts, deals }: {
  isAdmin: boolean; currentUserId: string; initialItems: TaskListItem[]; initialPagination: PaginationMeta;
  initialSummary: TaskSummary; initialSearch: string; owners: TaskOption[]; leads: TaskOption[]; contacts: TaskOption[]; deals: TaskOption[];
}) {
  const [tasks, setTasks] = React.useState(initialItems);
  const [pagination, setPagination] = React.useState(initialPagination);
  const [summary, setSummary] = React.useState(initialSummary);
  const [loading, setLoading] = React.useState(false);
  const [search, setSearch] = React.useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = React.useState(initialSearch);
  const [status, setStatus] = React.useState("ALL");
  const [ownerId, setOwnerId] = React.useState("ALL");
  const [bucket, setBucket] = React.useState("all");
  const [dueFrom, setDueFrom] = React.useState("");
  const [dueTo, setDueTo] = React.useState("");
  const [sortBy, setSortBy] = React.useState("dueDate");
  const [sortOrder, setSortOrder] = React.useState<"asc" | "desc">("asc");
  const [page, setPage] = React.useState(1);
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<TaskFormData | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const firstRender = React.useRef(true);

  React.useEffect(() => {
    const timer = setTimeout(() => { setDebouncedSearch(search); setPage(1); }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchTasks = React.useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: String(pagination.pageSize || 10), sortBy, sortOrder, bucket });
      if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
      if (status !== "ALL") params.set("status", status);
      if (isAdmin && ownerId !== "ALL") params.set("ownerId", ownerId);
      if (dueFrom) params.set("dueFrom", dueFrom);
      if (dueTo) params.set("dueTo", dueTo);
      const response = await fetch(`/api/tasks?${params.toString()}`);
      const json = await response.json();
      if (!response.ok) { toast.error(json?.error?.message ?? "Failed to load tasks."); return; }
      setTasks(json.data.tasks);
      setPagination(json.meta.pagination);
      setSummary(json.data.summary);
    } catch { toast.error("Network error while loading tasks."); }
    finally { setLoading(false); }
  }, [page, pagination.pageSize, sortBy, sortOrder, bucket, debouncedSearch, status, ownerId, isAdmin, dueFrom, dueTo]);

  React.useEffect(() => { if (firstRender.current) { firstRender.current = false; return; } void fetchTasks(); }, [fetchTasks]);

  async function changeStatus(task: TaskListItem, next: string) {
    if (task.status === next) return;
    setBusyId(task.id);
    try {
      const response = await fetch(`/api/tasks/${task.id}/status`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: next }) });
      const json = await response.json();
      if (!response.ok) { toast.error(json?.error?.message ?? "Could not update task status."); return; }
      toast.success(`Task marked ${next.toLowerCase()}.`);
      await fetchTasks();
    } catch { toast.error("Network error while updating task."); }
    finally { setBusyId(null); }
  }

  const taskInitial = (task: TaskListItem): TaskFormData => ({
    id: task.id, title: task.title, description: task.description ?? "", dueDate: task.dueDate.slice(0, 10),
    assignedToId: task.assignedToId, leadId: task.lead?.id ?? "", contactId: task.contact?.id ?? "", dealId: task.deal?.id ?? "",
  });
  const setBucketAndPage = (next: string) => { setBucket(next); setPage(1); };

  return <div className="space-y-6">
    <PageHeader title="Tasks" description="Plan follow-ups, keep ownership clear, and stay ahead of due dates." badge={<Badge variant="indigo">{pagination.total} tasks</Badge>} actions={<Button size="sm" onClick={() => { setEditing(null); setFormOpen(true); }}><Plus className="h-4 w-4" />New Task</Button>} />

    <div className="grid gap-4 sm:grid-cols-2">
      <Card className={`p-0 transition-shadow ${bucket === "upcoming" ? "ring-2 ring-indigo-500" : ""}`}><button type="button" onClick={() => setBucketAndPage("upcoming")} className="flex w-full items-center gap-4 p-5 text-left"><div className="rounded-lg bg-indigo-50 p-3 text-indigo-600"><CalendarClock className="h-5 w-5" /></div><div><p className="text-xs text-slate-500">Upcoming pending</p><p className="text-2xl font-semibold tabular-nums text-slate-900">{summary.upcoming}</p></div></button></Card>
      <Card className={`p-0 transition-shadow ${bucket === "overdue" ? "ring-2 ring-rose-500" : ""}`}><button type="button" onClick={() => setBucketAndPage("overdue")} className="flex w-full items-center gap-4 p-5 text-left"><div className="rounded-lg bg-rose-50 p-3 text-rose-600"><CircleAlert className="h-5 w-5" /></div><div><p className="text-xs text-slate-500">Overdue pending</p><p className="text-2xl font-semibold tabular-nums text-slate-900">{summary.overdue}</p></div></button></Card>
    </div>

    <Card className="p-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
        <div className="relative sm:col-span-2"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><Input type="search" aria-label="Search tasks" placeholder="Search tasks or related records..." value={search} onChange={(event) => setSearch(event.target.value)} className="pl-9" /></div>
        <Select value={status} onValueChange={(value) => { setStatus(value); setPage(1); }}><SelectTrigger aria-label="Filter by status"><SelectValue placeholder="All statuses" /></SelectTrigger><SelectContent><SelectItem value="ALL">All statuses</SelectItem><SelectItem value="PENDING">Pending</SelectItem><SelectItem value="COMPLETED">Completed</SelectItem><SelectItem value="CANCELLED">Cancelled</SelectItem></SelectContent></Select>
        <Select value={bucket} onValueChange={setBucketAndPage}><SelectTrigger aria-label="Filter upcoming and overdue"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All due dates</SelectItem><SelectItem value="upcoming">Upcoming</SelectItem><SelectItem value="overdue">Overdue</SelectItem></SelectContent></Select>
        {isAdmin && <Select value={ownerId} onValueChange={(value) => { setOwnerId(value); setPage(1); }}><SelectTrigger aria-label="Filter by assigned user"><SelectValue placeholder="All users" /></SelectTrigger><SelectContent><SelectItem value="ALL">All users</SelectItem>{owners.map((item) => <SelectItem key={item.id} value={item.id}>{item.label}</SelectItem>)}</SelectContent></Select>}
        <Select value={`${sortBy}:${sortOrder}`} onValueChange={(value) => { const [field, order] = value.split(":"); setSortBy(field); setSortOrder(order as "asc" | "desc"); }}><SelectTrigger aria-label="Sort tasks"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="dueDate:asc">Due soonest</SelectItem><SelectItem value="dueDate:desc">Due latest</SelectItem><SelectItem value="title:asc">Title A to Z</SelectItem><SelectItem value="createdAt:desc">Recently created</SelectItem><SelectItem value="status:asc">Status</SelectItem></SelectContent></Select>
        <div className="flex items-center gap-2 sm:col-span-2 xl:col-span-6"><Label htmlFor="task-due-from" className="whitespace-nowrap text-xs text-slate-500">Due between</Label><Input id="task-due-from" type="date" value={dueFrom} onChange={(event) => { setDueFrom(event.target.value); setPage(1); }} aria-label="Due from date" /><span className="text-xs text-slate-400">and</span><Input type="date" value={dueTo} onChange={(event) => { setDueTo(event.target.value); setPage(1); }} aria-label="Due to date" /><Button type="button" variant="ghost" size="sm" onClick={() => { setDueFrom(""); setDueTo(""); setPage(1); }}>Clear dates</Button>{bucket !== "all" && <Button type="button" variant="ghost" size="sm" onClick={() => setBucketAndPage("all")}>Show all</Button>}</div>
      </div>
    </Card>

    <Card className="overflow-hidden">
      <div className="overflow-x-auto"><Table>
        <TableHeader><TableRow><TableHead>Task</TableHead><TableHead>Due date</TableHead><TableHead>Assigned to</TableHead><TableHead>Related record</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
        <TableBody>
          {loading ? Array.from({ length: 5 }).map((_, index) => <TableRow key={`skeleton-${index}`}>{Array.from({ length: 6 }).map((__, cell) => <TableCell key={cell}><Skeleton className="h-5 w-full max-w-36" /></TableCell>)}</TableRow>) : tasks.length === 0 ? <TableRow><TableCell colSpan={6} className="p-0"><EmptyState icon={ClipboardList} title="No tasks found" description="Adjust the filters or create a follow-up task." action={<Button size="sm" onClick={() => { setEditing(null); setFormOpen(true); }}><Plus className="h-4 w-4" />Create task</Button>} /></TableCell></TableRow> : tasks.map((task) => {
            const related = task.lead ? { label: task.lead.fullName, href: `/leads/${task.lead.id}` } : task.contact ? { label: task.contact.name, href: `/contacts/${task.contact.id}` } : task.deal ? { label: task.deal.title, href: `/deals/${task.deal.id}` } : null;
            const overdue = task.status === "PENDING" && new Date(task.dueDate).getTime() < new Date(summary.now).getTime();
            return <TableRow key={task.id}>
              <TableCell className="min-w-52"><Link href={`/tasks/${task.id}`} className="font-medium text-slate-900 hover:text-indigo-700">{task.title}</Link>{task.description && <p className="mt-0.5 max-w-64 truncate text-xs text-slate-500">{task.description}</p>}</TableCell>
              <TableCell className="whitespace-nowrap"><span className={overdue ? "font-medium text-rose-600" : "text-slate-700"}>{formatCalendarDate(task.dueDate)}</span>{overdue && <Badge variant="danger" className="ml-2">Overdue</Badge>}</TableCell>
              <TableCell className="whitespace-nowrap">{task.assignedTo.name}</TableCell>
              <TableCell>{related ? <Link href={related.href} className="text-indigo-700 hover:underline">{related.label}</Link> : <span className="text-slate-400">—</span>}</TableCell>
              <TableCell><div className="flex min-w-36 flex-col gap-1.5"><TaskStatusBadge status={task.status} /><Select value={task.status} disabled={busyId === task.id} onValueChange={(value) => void changeStatus(task, value)}><SelectTrigger aria-label={`Change status for ${task.title}`} className="h-8 text-xs"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="PENDING">Pending</SelectItem><SelectItem value="COMPLETED">Completed</SelectItem><SelectItem value="CANCELLED">Cancelled</SelectItem></SelectContent></Select></div></TableCell>
              <TableCell><div className="flex justify-end gap-1"><Button asChild variant="ghost" size="icon" aria-label="View task"><Link href={`/tasks/${task.id}`}><Eye className="h-4 w-4" /></Link></Button><Button variant="ghost" size="icon" aria-label="Edit task" onClick={() => { setEditing(taskInitial(task)); setFormOpen(true); }}><Pencil className="h-4 w-4" /></Button></div></TableCell>
            </TableRow>;
          })}
        </TableBody>
      </Table></div>
      <PaginationBar page={pagination.page} pageSize={pagination.pageSize} total={pagination.total} totalPages={pagination.totalPages} disabled={loading} onPageChange={setPage} />
    </Card>
    <TaskFormDialog open={formOpen} onOpenChange={setFormOpen} isAdmin={isAdmin} defaultOwnerId={currentUserId} owners={owners} leads={leads} contacts={contacts} deals={deals} initialData={editing} onSaved={() => void fetchTasks()} />
  </div>;
}
