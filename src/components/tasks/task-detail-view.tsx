"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, Check, ClipboardCheck, Pencil, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import { PageHeader } from "@/components/shared/page-header";
import { TaskStatusBadge } from "@/components/shared/status-badge";
import { TaskFormDialog, type TaskFormData, type TaskOption } from "@/components/tasks/task-form-dialog";
import { formatCalendarDate, formatDateTime } from "@/lib/utils/format";

export interface TaskDetailData {
  id: string; title: string; description: string | null; dueDate: string; status: "PENDING" | "COMPLETED" | "CANCELLED";
  assignedToId: string; completedAt: string | null; createdAt: string; updatedAt: string;
  assignedTo: { id: string; name: string; email: string };
  lead: { id: string; fullName: string; email: string } | null;
  contact: { id: string; name: string; email: string } | null;
  deal: { id: string; title: string; stage: string } | null;
}

export function TaskDetailView({ task, isAdmin, currentUserId, owners, leads, contacts, deals }: {
  task: TaskDetailData; isAdmin: boolean; currentUserId: string; owners: TaskOption[]; leads: TaskOption[]; contacts: TaskOption[]; deals: TaskOption[];
}) {
  const router = useRouter();
  const [editing, setEditing] = React.useState(false);
  const [updating, setUpdating] = React.useState(false);

  async function setStatus(status: TaskDetailData["status"]) {
    if (status === task.status) return;
    setUpdating(true);
    try {
      const response = await fetch(`/api/tasks/${task.id}/status`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
      const json = await response.json();
      if (!response.ok) { toast.error(json?.error?.message ?? "Could not update task."); return; }
      toast.success(`Task marked ${status.toLowerCase()}.`);
      router.refresh();
    } catch { toast.error("Network error while updating task."); }
    finally { setUpdating(false); }
  }

  const initialData: TaskFormData = {
    id: task.id, title: task.title, description: task.description ?? "", dueDate: task.dueDate.slice(0, 10),
    assignedToId: task.assignedToId, leadId: task.lead?.id ?? "", contactId: task.contact?.id ?? "", dealId: task.deal?.id ?? "",
  };
  const relationship = task.lead ? { label: task.lead.fullName, href: `/leads/${task.lead.id}`, secondary: task.lead.email }
    : task.contact ? { label: task.contact.name, href: `/contacts/${task.contact.id}`, secondary: task.contact.email }
      : task.deal ? { label: task.deal.title, href: `/deals/${task.deal.id}`, secondary: task.deal.stage.replaceAll("_", " ") } : null;

  return <div className="space-y-6">
    <Breadcrumbs items={[{ label: "Tasks", href: "/tasks" }, { label: task.title }]} />
    <PageHeader title={task.title} description="Follow-up task" badge={<TaskStatusBadge status={task.status} />} actions={<Button variant="outline" size="sm" onClick={() => setEditing(true)}><Pencil className="h-3.5 w-3.5" />Edit task</Button>} />

    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2"><CardHeader><CardTitle>Task details</CardTitle><CardDescription>Keep follow-up status and next steps current.</CardDescription></CardHeader><CardContent className="grid gap-6 sm:grid-cols-2">
        <div className="flex gap-3"><CalendarDays className="mt-0.5 h-4 w-4 text-indigo-600" /><div><p className="text-xs text-slate-500">Due date</p><p className="font-medium text-slate-900">{formatCalendarDate(task.dueDate)}</p></div></div>
        <div className="flex gap-3"><UserRound className="mt-0.5 h-4 w-4 text-indigo-600" /><div><p className="text-xs text-slate-500">Assigned to</p><p className="font-medium text-slate-900">{task.assignedTo.name}</p><p className="text-xs text-slate-500">{task.assignedTo.email}</p></div></div>
        <div className="border-t border-slate-100 pt-4 sm:col-span-2"><p className="text-xs font-medium uppercase tracking-wide text-slate-500">Description</p><p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{task.description || "No description provided."}</p></div>
        <div className="border-t border-slate-100 pt-4 sm:col-span-2"><p className="text-xs font-medium uppercase tracking-wide text-slate-500">Related record</p>{relationship ? <div className="mt-2"><Link href={relationship.href} className="text-sm font-medium text-indigo-700 hover:underline">{relationship.label}</Link><p className="text-xs text-slate-500">{relationship.secondary}</p></div> : <p className="mt-2 text-sm text-slate-500">No linked record</p>}</div>
        {task.completedAt && <div className="border-t border-slate-100 pt-4 sm:col-span-2"><p className="text-xs text-slate-500">Completed</p><p className="text-sm text-slate-700">{formatDateTime(task.completedAt)}</p></div>}
      </CardContent></Card>

      <Card className="h-fit"><CardHeader><CardTitle className="flex items-center gap-2"><ClipboardCheck className="h-4 w-4 text-indigo-600" />Update status</CardTitle><CardDescription>Choose the current state of this follow-up.</CardDescription></CardHeader><CardContent className="space-y-2">
        {(["PENDING", "COMPLETED", "CANCELLED"] as const).map((status) => <Button key={status} type="button" variant={task.status === status ? "default" : "outline"} className="w-full justify-start" disabled={updating || task.status === status} onClick={() => void setStatus(status)}>{status === "COMPLETED" && <Check className="h-4 w-4" />}{status.charAt(0) + status.slice(1).toLowerCase()}</Button>)}
      </CardContent></Card>
    </div>
    <div className="text-xs text-slate-400">Created {formatDateTime(task.createdAt)} · Updated {formatDateTime(task.updatedAt)}</div>
    <TaskFormDialog open={editing} onOpenChange={setEditing} isAdmin={isAdmin} defaultOwnerId={currentUserId} owners={owners} leads={leads} contacts={contacts} deals={deals} initialData={initialData} onSaved={() => router.refresh()} />
  </div>;
}
