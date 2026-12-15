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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DEAL_STAGE_OPTIONS } from "@/lib/utils/deal-stages";

export interface DealOption { id: string; label: string }
export type DealStageValue = "NEW_OPPORTUNITY" | "IN_DISCUSSION" | "PROPOSAL" | "NEGOTIATION" | "WON" | "LOST";
export interface DealFormValues {
  id?: string;
  title: string;
  estimatedValue: string;
  expectedCloseDate: string;
  stage: DealStageValue;
  assignedToId: string;
  leadId: string;
  companyId: string;
  contactId: string;
}

const formSchema = z.object({
  title: z.string().trim().min(2, "Title must be at least 2 characters.").max(160),
  estimatedValue: z.string().trim().regex(/^\d{1,10}(\.\d{1,2})?$/, "Enter an amount with up to two decimal places."),
  expectedCloseDate: z.string().optional(),
  stage: z.enum(["NEW_OPPORTUNITY", "IN_DISCUSSION", "PROPOSAL", "NEGOTIATION", "WON", "LOST"]),
  assignedToId: z.string().optional(),
  leadId: z.string().optional(),
  companyId: z.string().optional(),
  contactId: z.string().optional(),
});
type FormValues = z.infer<typeof formSchema>;

const EMPTY: FormValues = {
  title: "", estimatedValue: "", expectedCloseDate: "", stage: "NEW_OPPORTUNITY",
  assignedToId: "__none__", leadId: "__none__", companyId: "__none__", contactId: "__none__",
};

export function DealFormDialog({
  open, onOpenChange, isAdmin, defaultOwnerId, owners, leads, companies, contacts, initialData, onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isAdmin: boolean;
  defaultOwnerId: string;
  owners: DealOption[];
  leads: DealOption[];
  companies: DealOption[];
  contacts: DealOption[];
  initialData?: DealFormValues | null;
  onSaved: () => void;
}) {
  const [saving, setSaving] = React.useState(false);
  const { control, register, handleSubmit, setValue, reset, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(formSchema), defaultValues: EMPTY,
  });
  const assignedToId = useWatch({ control, name: "assignedToId" });
  const leadId = useWatch({ control, name: "leadId" });
  const companyId = useWatch({ control, name: "companyId" });
  const contactId = useWatch({ control, name: "contactId" });
  const stage = useWatch({ control, name: "stage" });

  React.useEffect(() => {
    if (!open) return;
    reset(initialData ? {
      title: initialData.title,
      estimatedValue: initialData.estimatedValue,
      expectedCloseDate: initialData.expectedCloseDate,
      stage: initialData.stage,
      assignedToId: initialData.assignedToId || "__none__",
      leadId: initialData.leadId || "__none__",
      companyId: initialData.companyId || "__none__",
      contactId: initialData.contactId || "__none__",
    } : { ...EMPTY, assignedToId: defaultOwnerId || "__none__" });
  }, [open, initialData, defaultOwnerId, reset]);

  async function save(values: FormValues) {
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        title: values.title,
        estimatedValue: Number(values.estimatedValue),
        expectedCloseDate: values.expectedCloseDate || null,
      };
      const selectedLead = values.leadId && values.leadId !== "__none__" ? values.leadId : "";
      const selectedCompany = values.companyId && values.companyId !== "__none__" ? values.companyId : "";
      const selectedContact = values.contactId && values.contactId !== "__none__" ? values.contactId : "";
      if (!initialData || selectedLead !== initialData.leadId) payload.leadId = selectedLead || null;
      if (!initialData || selectedCompany !== initialData.companyId) payload.companyId = selectedCompany || null;
      if (!initialData || selectedContact !== initialData.contactId) payload.contactId = selectedContact || null;
      if (!initialData) payload.stage = values.stage;
      if (isAdmin) payload.assignedToId = values.assignedToId === "__none__" ? defaultOwnerId : values.assignedToId;
      const response = await fetch(initialData ? `/api/deals/${initialData.id}` : "/api/deals", {
        method: initialData ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await response.json();
      if (!response.ok) {
        toast.error(json?.error?.message ?? "Could not save deal.");
        return;
      }
      toast.success(initialData ? "Deal updated." : "Deal created.");
      onOpenChange(false);
      onSaved();
    } catch {
      toast.error("Network error while saving deal.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{initialData ? "Edit deal" : "Create deal"}</DialogTitle>
          <DialogDescription>Capture the opportunity, its value, owner, and related CRM records.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(save)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="deal-title">Deal title</Label>
              <Input id="deal-title" {...register("title")} placeholder="Northstar annual contract" />
              {errors.title && <p className="text-xs text-rose-600">{errors.title.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="deal-value">Estimated value (USD)</Label>
              <Input id="deal-value" inputMode="decimal" {...register("estimatedValue")} placeholder="25000.00" />
              {errors.estimatedValue && <p className="text-xs text-rose-600">{errors.estimatedValue.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="deal-close-date">Expected close date</Label>
              <Input id="deal-close-date" type="date" {...register("expectedCloseDate")} />
              {errors.expectedCloseDate && <p className="text-xs text-rose-600">{errors.expectedCloseDate.message}</p>}
            </div>
            {!initialData && <div className="space-y-1.5">
              <Label>Starting stage</Label>
              <Select value={stage} onValueChange={(v) => setValue("stage", v as FormValues["stage"])}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{DEAL_STAGE_OPTIONS.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>}
            {isAdmin && <div className="space-y-1.5">
              <Label>Assigned representative</Label>
              <Select value={assignedToId} onValueChange={(v) => setValue("assignedToId", v)}>
                <SelectTrigger><SelectValue placeholder="Select an owner" /></SelectTrigger>
                <SelectContent><SelectItem value="__none__">Current administrator</SelectItem>{owners.map((owner) => <SelectItem key={owner.id} value={owner.id}>{owner.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>}
            <div className="space-y-1.5">
              <Label>Related lead</Label>
              <Select value={leadId} onValueChange={(v) => setValue("leadId", v)}>
                <SelectTrigger><SelectValue placeholder="No linked lead" /></SelectTrigger>
                <SelectContent><SelectItem value="__none__">None</SelectItem>{leads.map((item) => <SelectItem key={item.id} value={item.id}>{item.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Related company</Label>
              <Select value={companyId} onValueChange={(v) => setValue("companyId", v)}>
                <SelectTrigger><SelectValue placeholder="No linked company" /></SelectTrigger>
                <SelectContent><SelectItem value="__none__">None</SelectItem>{companies.map((item) => <SelectItem key={item.id} value={item.id}>{item.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Related contact</Label>
              <Select value={contactId} onValueChange={(v) => setValue("contactId", v)}>
                <SelectTrigger><SelectValue placeholder="No linked contact" /></SelectTrigger>
                <SelectContent><SelectItem value="__none__">None</SelectItem>{contacts.map((item) => <SelectItem key={item.id} value={item.id}>{item.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving..." : initialData ? "Save changes" : "Create deal"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
