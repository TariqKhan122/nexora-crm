"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Activity as ActivityIcon, CalendarClock, MessageSquare, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDateTime } from "@/lib/utils/format";

export interface ActivityItem {
  id: string;
  type: string;
  content: string;
  createdAt: string;
  createdBy: { id: string; name: string };
}

export function ActivityTimeline({
  activities, targetType, targetId, title = "Activity history",
}: {
  activities: ActivityItem[];
  targetType: "lead" | "contact" | "deal";
  targetId: string;
  title?: string;
}) {
  const router = useRouter();
  const [type, setType] = React.useState("NOTE");
  const [content, setContent] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  async function addActivity(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!content.trim()) { toast.error("Enter an activity note first."); return; }
    setSaving(true);
    try {
      const response = await fetch("/api/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, content, [`${targetType}Id`]: targetId }),
      });
      const json = await response.json();
      if (!response.ok) { toast.error(json?.error?.message ?? "Could not save activity."); return; }
      toast.success("Activity added.");
      setContent("");
      router.refresh();
    } catch { toast.error("Network error while saving activity."); }
    finally { setSaving(false); }
  }

  return <Card>
    <CardHeader>
      <CardTitle className="flex items-center gap-2"><ActivityIcon className="h-4 w-4 text-indigo-600" />{title}</CardTitle>
      <CardDescription>Interactions are timestamped and shown newest first.</CardDescription>
    </CardHeader>
    <CardContent className="space-y-5">
      <form onSubmit={addActivity} className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-4">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem]">
          <div className="space-y-1.5"><Label htmlFor={`activity-${targetId}`}>Add an interaction note</Label><Textarea id={`activity-${targetId}`} value={content} onChange={(event) => setContent(event.target.value)} maxLength={5000} placeholder="Summarize a call, meeting, email, or note..." /></div>
          <div className="space-y-1.5"><Label>Type</Label><Select value={type} onValueChange={setType}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="NOTE">Note</SelectItem><SelectItem value="CALL">Call</SelectItem><SelectItem value="EMAIL">Email</SelectItem><SelectItem value="MEETING">Meeting</SelectItem><SelectItem value="STATUS_CHANGE">Status change</SelectItem></SelectContent></Select></div>
        </div>
        <div className="flex justify-end"><Button type="submit" size="sm" disabled={saving || !content.trim()}>{saving ? "Saving..." : <><Plus className="h-3.5 w-3.5" />Add activity</>}</Button></div>
      </form>
      {activities.length === 0 ? <EmptyState icon={MessageSquare} title="No activity yet" description="Add the first interaction to start this timeline." /> : <ol className="space-y-0">
        {activities.map((item, index) => <li key={item.id} className="relative flex gap-3 pb-5 last:pb-0">
          {index < activities.length - 1 && <span aria-hidden="true" className="absolute left-[7px] top-4 h-full w-px bg-slate-200" />}
          <span className="relative mt-1 h-4 w-4 shrink-0 rounded-full border-2 border-indigo-500 bg-white" />
          <div className="min-w-0 flex-1 rounded-md border border-slate-100 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs font-semibold uppercase tracking-wide text-indigo-700">{item.type.replaceAll("_", " ")}</span><span className="flex items-center gap-1 text-[11px] text-slate-500"><CalendarClock className="h-3 w-3" />{formatDateTime(item.createdAt)}</span></div>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{item.content}</p>
            <p className="mt-2 text-xs text-slate-400">By {item.createdBy.name}</p>
          </div>
        </li>)}
      </ol>}
    </CardContent>
  </Card>;
}
