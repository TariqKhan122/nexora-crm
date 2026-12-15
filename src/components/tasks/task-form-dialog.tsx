"use client";

import * as React from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export interface TaskOption { id: string; label: string }
export interface TaskFormData {
  id?: string;
  title: string;
  description: string;
  dueDate: string;
  assignedToId: string;
  leadId: string;
  contactId: string;
  dealId: string;
}

const schema = z.object({
  title: z.string().trim().min(2, "Title must be at least 2 characters.").max(160),
  description: z.string().trim().max(5000).optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a due date."),
  assignedToId: z.string().optional(),
  leadId: z.string().optional(),
  contactId: z.string().optional(),
  dealId: z.string().optional(),
}).superRefine((values, context) => {
  const linked = [values.leadId, values.contactId, values.dealId].filter((value) => value && value !== "__none__");
  if (linked.length > 1) context.addIssue({ code: "custom", message: "Choose no more than one related record." });
});
type FormValues = z.infer<typeof schema>;
const EMPTY: FormValues = { title: "", description: "", dueDate: "", assignedToId: "__none__", leadId: "__none__", contactId: "__none__", dealId: "__none__" };

export function TaskFormDialog({ open, onOpenChange, isAdmin, defaultOwnerId, owners, leads, contacts, deals, initialData, onSaved }: {
  open: boolean; onOpenChange: (open: boolean) => void; isAdmin: boolean; defaultOwnerId: string;
  owners: TaskOption[]; leads: TaskOption[]; contacts: TaskOption[]; deals: TaskOption[];
  initialData?: TaskFormData | null; onSaved: () => void;
}) {
  const [saving, setSaving] = React.useState(false);
  const { control, register, handleSubmit, setValue, reset, formState: { errors } } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: EMPTY });
  const assignedToId = useWatch({ control, name: "assignedToId" });
  const leadId = useWatch({ control, name: "leadId" });
  const contactId = useWatch({ control, name: "contactId" });
  const dealId = useWatch({ control, name: "dealId" });

  React.useEffect(() => {
    if (!open) return;
    reset(initialData ? {
      title: initialData.title, description: initialData.description, dueDate: initialData.dueDate,
      assignedToId: initialData.assignedToId || "__none__", leadId: initialData.leadId || "__none__",
      contactId: initialData.contactId || "__none__", dealId: initialData.dealId || "__none__",
    } : { ...EMPTY, assignedToId: defaultOwnerId || "__none__" });
  }, [open, initialData, defaultOwnerId, reset]);

  async function save(values: FormValues) {
    setSaving(true);
    try {
      const selected = (value: string | undefined) => value && value !== "__none__" ? value : "";
      const payload: Record<string, unknown> = { title: values.title, description: values.description || null, dueDate: values.dueDate };
      if (!initialData || selected(values.leadId) !== initialData.leadId) payload.leadId = selected(values.leadId) || null;
      if (!initialData || selected(values.contactId) !== initialData.contactId) payload.contactId = selected(values.contactId) || null;
      if (!initialData || selected(values.dealId) !== initialData.dealId) payload.dealId = selected(values.dealId) || null;
      if (isAdmin) payload.assignedToId = selected(values.assignedToId) || defaultOwnerId;
      const response = await fetch(initialData ? `/api/tasks/${initialData.id}` : "/api/tasks", {
        method: initialData ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      });
      const json = await response.json();
      if (!response.ok) { toast.error(json?.error?.message ?? "Could not save task."); return; }
      toast.success(initialData ? "Task updated." : "Task created.");
      onOpenChange(false);
      onSaved();
    } catch { toast.error("Network error while saving task."); }
    finally { setSaving(false); }
  }

  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
      <DialogHeader><DialogTitle>{initialData ? "Edit task" : "Create task"}</DialogTitle><DialogDescription>Set an owner, due date, and optional related CRM record.</DialogDescription></DialogHeader>
      <form onSubmit={handleSubmit(save)} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="task-title">Title</Label><Input id="task-title" {...register("title")} placeholder="Call customer about proposal" />{errors.title && <p className="text-xs text-rose-600">{errors.title.message}</p>}</div>
          <div className="space-y-1.5"><Label htmlFor="task-due">Due date</Label><Input id="task-due" type="date" {...register("dueDate")} />{errors.dueDate && <p className="text-xs text-rose-600">{errors.dueDate.message}</p>}</div>
          {isAdmin && <div className="space-y-1.5"><Label>Assigned user</Label><Select value={assignedToId} onValueChange={(value) => setValue("assignedToId", value)}><SelectTrigger><SelectValue placeholder="Select an owner" /></SelectTrigger><SelectContent><SelectItem value="__none__">Current administrator</SelectItem>{owners.map((item) => <SelectItem key={item.id} value={item.id}>{item.label}</SelectItem>)}</SelectContent></Select></div>}
          <div className="space-y-1.5"><Label>Related lead</Label><Select value={leadId} onValueChange={(value) => setValue("leadId", value)}><SelectTrigger><SelectValue placeholder="None" /></SelectTrigger><SelectContent><SelectItem value="__none__">None</SelectItem>{leads.map((item) => <SelectItem key={item.id} value={item.id}>{item.label}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-1.5"><Label>Related contact</Label><Select value={contactId} onValueChange={(value) => setValue("contactId", value)}><SelectTrigger><SelectValue placeholder="None" /></SelectTrigger><SelectContent><SelectItem value="__none__">None</SelectItem>{contacts.map((item) => <SelectItem key={item.id} value={item.id}>{item.label}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-1.5 sm:col-span-2"><Label>Related deal</Label><Select value={dealId} onValueChange={(value) => setValue("dealId", value)}><SelectTrigger><SelectValue placeholder="None" /></SelectTrigger><SelectContent><SelectItem value="__none__">None</SelectItem>{deals.map((item) => <SelectItem key={item.id} value={item.id}>{item.label}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="task-description">Description</Label><Textarea id="task-description" {...register("description")} maxLength={5000} placeholder="Optional context or next steps" />{errors.description && <p className="text-xs text-rose-600">{errors.description.message}</p>}</div>
        </div>
        <DialogFooter><Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? "Saving..." : initialData ? "Save changes" : "Create task"}</Button></DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}
