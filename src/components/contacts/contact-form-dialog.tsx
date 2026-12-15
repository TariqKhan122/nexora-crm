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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { SelectOption } from "@/components/leads/lead-form-dialog";

export interface ContactFormInitialValues {
  id?: string;
  name: string;
  email: string;
  phone: string;
  companyId: string;
}

const formSchema = z.object({
  name: z.string().trim().min(2, "Contact name must be at least 2 characters."),
  email: z.string().trim().email("Enter a valid contact email address."),
  phone: z.string().trim().max(40).optional(),
  companyId: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

export function ContactFormDialog({
  open,
  onOpenChange,
  companies,
  initialData,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  companies: SelectOption[];
  initialData?: ContactFormInitialValues | null;
  onSaved: () => void;
}) {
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
    defaultValues: { name: "", email: "", phone: "", companyId: "__none__" },
  });

  React.useEffect(() => {
    if (!open) return;
    if (initialData) {
      reset({
        name: initialData.name,
        email: initialData.email,
        phone: initialData.phone,
        companyId: initialData.companyId || "__none__",
      });
    } else {
      reset({ name: "", email: "", phone: "", companyId: "__none__" });
    }
  }, [open, initialData, reset]);

  const companyId = useWatch({ control, name: "companyId" });

  async function onSubmit(values: FormValues) {
    try {
      const url = isEdit
        ? `/api/contacts/${initialData?.id}`
        : "/api/contacts";
      const response = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: values.name,
          email: values.email,
          phone: values.phone || null,
          companyId:
            values.companyId && values.companyId !== "__none__"
              ? values.companyId
              : null,
        }),
      });
      const json = await response.json();
      if (!response.ok) {
        toast.error(json?.error?.message ?? "Failed to save contact.");
        return;
      }

      toast.success(isEdit ? "Contact updated." : "Contact created.");
      onOpenChange(false);
      onSaved();
    } catch {
      toast.error("Network error while saving contact.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "Edit Contact" : "Create New Contact"}
          </DialogTitle>
          <DialogDescription>
            Store decision-maker details and link them to an organization.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="contact-name">Full name *</Label>
            <Input
              id="contact-name"
              placeholder="Devon Brooks"
              {...register("name")}
            />
            {errors.name && (
              <p className="text-xs text-rose-600">{errors.name.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="contact-email">Email *</Label>
            <Input
              id="contact-email"
              type="email"
              placeholder="devon@company.com"
              {...register("email")}
            />
            {errors.email && (
              <p className="text-xs text-rose-600">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="contact-phone">Phone</Label>
            <Input
              id="contact-phone"
              placeholder="+1-555-0102"
              {...register("phone")}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Company</Label>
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
                  : "Create Contact"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
