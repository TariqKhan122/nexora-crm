"use client";

import * as React from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatCalendarDate } from "@/lib/utils/format";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface SelectOption {
  id: string;
  label: string;
}

export interface LeadFormInitialValues {
  id?: string;
  fullName: string;
  email: string;
  phone: string;
  companyName: string;
  companyId: string;
  contactId: string;
  source: "WEBSITE" | "REFERRAL" | "SOCIAL_MEDIA" | "OTHER";
  status: "NEW" | "CONTACTED" | "QUALIFIED" | "CONVERTED" | "LOST";
  priority: "LOW" | "MEDIUM" | "HIGH";
  assignedToId: string;
  notes: string;
}

const formSchema = z.object({
  fullName: z.string().trim().min(2, "Name must be at least 2 characters."),
  email: z.string().trim().email("Enter a valid email address."),
  phone: z.string().trim().max(40).optional(),
  companyName: z.string().trim().max(120).optional(),
  companyId: z.string().optional(),
  contactId: z.string().optional(),
  source: z.enum(["WEBSITE", "REFERRAL", "SOCIAL_MEDIA", "OTHER"]),
  status: z.enum(["NEW", "CONTACTED", "QUALIFIED", "CONVERTED", "LOST"]),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]),
  assignedToId: z.string().optional(),
  notes: z.string().trim().max(5000).optional(),
});

type FormValues = z.infer<typeof formSchema>;

interface LeadFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isAdmin: boolean;
  owners: SelectOption[];
  companies: SelectOption[];
  contacts: SelectOption[];
  initialData?: LeadFormInitialValues | null;
  onSaved: () => void;
}

const EMPTY_VALUES: FormValues = {
  fullName: "",
  email: "",
  phone: "",
  companyName: "",
  companyId: "__none__",
  contactId: "__none__",
  source: "WEBSITE",
  status: "NEW",
  priority: "MEDIUM",
  assignedToId: "__unassigned__",
  notes: "",
};

export function LeadFormDialog({
  open,
  onOpenChange,
  isAdmin,
  owners,
  companies,
  contacts,
  initialData,
  onSaved,
}: LeadFormDialogProps) {
  const isEdit = Boolean(initialData?.id);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: EMPTY_VALUES,
  });

  React.useEffect(() => {
    if (!open) return;
    if (initialData) {
      reset({
        fullName: initialData.fullName,
        email: initialData.email,
        phone: initialData.phone,
        companyName: initialData.companyName,
        companyId: initialData.companyId || "__none__",
        contactId: initialData.contactId || "__none__",
        source: initialData.source,
        status: initialData.status,
        priority: initialData.priority,
        assignedToId: initialData.assignedToId || "__unassigned__",
        notes: initialData.notes,
      });
    } else {
      reset(EMPTY_VALUES);
    }
  }, [open, initialData, reset]);

  const source = useWatch({ control, name: "source" });
  const status = useWatch({ control, name: "status" });
  const priority = useWatch({ control, name: "priority" });
  const companyId = useWatch({ control, name: "companyId" });
  const contactId = useWatch({ control, name: "contactId" });
  const assignedToId = useWatch({ control, name: "assignedToId" });

  async function onSubmit(values: FormValues) {
    const payload: Record<string, unknown> = {
      fullName: values.fullName,
      email: values.email,
      phone: values.phone || null,
      companyName: values.companyName || null,
      companyId:
        values.companyId && values.companyId !== "__none__"
          ? values.companyId
          : null,
      contactId:
        values.contactId && values.contactId !== "__none__"
          ? values.contactId
          : null,
      source: values.source,
      status: values.status,
      priority: values.priority,
      notes: values.notes || null,
    };

    if (isAdmin) {
      payload.assignedToId =
        values.assignedToId && values.assignedToId !== "__unassigned__"
          ? values.assignedToId
          : null;
    }

    try {
      const url = isEdit ? `/api/leads/${initialData?.id}` : "/api/leads";
      const response = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await response.json();
      if (!response.ok) {
        toast.error(json?.error?.message ?? "Failed to save lead.");
        return;
      }

      const followUpTask = json?.data?.automation?.followUpTask;
      if (followUpTask) {
        toast.success(`Lead qualified. Follow-up task created and due ${formatCalendarDate(followUpTask.dueDate)}.`);
      } else {
        toast.success(isEdit ? "Lead updated." : "Lead created.");
      }
      onOpenChange(false);
      onSaved();
    } catch {
      toast.error("Network error while saving lead.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Lead" : "Create New Lead"}</DialogTitle>
          <DialogDescription>
            Capture lead contact details, qualification stage, and company
            association.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="lead-name">Full name *</Label>
              <Input
                id="lead-name"
                placeholder="Elena Vance"
                {...register("fullName")}
              />
              {errors.fullName && (
                <p className="text-xs text-rose-600">{errors.fullName.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lead-email">Email *</Label>
              <Input
                id="lead-email"
                type="email"
                placeholder="elena@company.com"
                {...register("email")}
              />
              {errors.email && (
                <p className="text-xs text-rose-600">{errors.email.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lead-phone">Phone</Label>
              <Input
                id="lead-phone"
                placeholder="+1-555-0199"
                {...register("phone")}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lead-company-name">Company name (text)</Label>
              <Input
                id="lead-company-name"
                placeholder="Northstar Logistics"
                {...register("companyName")}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Linked Company</Label>
              <Select
                value={companyId || "__none__"}
                onValueChange={(val) => setValue("companyId", val)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">None</SelectItem>
                  {companies.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Linked Contact</Label>
              <Select
                value={contactId || "__none__"}
                onValueChange={(val) => setValue("contactId", val)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">None</SelectItem>
                  {contacts.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Source</Label>
              <Select
                value={source}
                onValueChange={(val) =>
                  setValue("source", val as FormValues["source"])
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="WEBSITE">Website</SelectItem>
                  <SelectItem value="REFERRAL">Referral</SelectItem>
                  <SelectItem value="SOCIAL_MEDIA">Social Media</SelectItem>
                  <SelectItem value="OTHER">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select
                value={status}
                onValueChange={(val) =>
                  setValue("status", val as FormValues["status"])
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NEW">New</SelectItem>
                  <SelectItem value="CONTACTED">Contacted</SelectItem>
                  <SelectItem value="QUALIFIED">Qualified</SelectItem>
                  <SelectItem value="CONVERTED">Converted</SelectItem>
                  <SelectItem value="LOST">Lost</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Priority</Label>
              <Select
                value={priority}
                onValueChange={(val) =>
                  setValue("priority", val as FormValues["priority"])
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="LOW">Low</SelectItem>
                  <SelectItem value="MEDIUM">Medium</SelectItem>
                  <SelectItem value="HIGH">High</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {isAdmin && (
              <div className="space-y-1.5">
                <Label>Assigned Representative</Label>
                <Select
                  value={assignedToId || "__unassigned__"}
                  onValueChange={(val) => setValue("assignedToId", val)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Unassigned" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__unassigned__">Unassigned</SelectItem>
                    {owners.map((owner) => (
                      <SelectItem key={owner.id} value={owner.id}>
                        {owner.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="lead-notes">Notes</Label>
            <Textarea
              id="lead-notes"
              rows={3}
              placeholder="Qualification notes, budget context, or next steps..."
              {...register("notes")}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? "Saving..."
                : isEdit
                  ? "Save Changes"
                  : "Create Lead"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
