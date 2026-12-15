"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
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

export interface CompanyFormInitialValues {
  id?: string;
  name: string;
  website: string;
  industry: string;
}

const formSchema = z.object({
  name: z.string().trim().min(2, "Company name must be at least 2 characters."),
  website: z.string().trim().max(255, "Website URL is too long.").optional(),
  industry: z.string().trim().max(100, "Industry is too long.").optional(),
});

type FormValues = z.infer<typeof formSchema>;

export function CompanyFormDialog({
  open,
  onOpenChange,
  initialData,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialData?: CompanyFormInitialValues | null;
  onSaved: () => void;
}) {
  const isEdit = Boolean(initialData?.id);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: "", website: "", industry: "" },
  });

  React.useEffect(() => {
    if (!open) return;
    if (initialData) {
      reset({
        name: initialData.name,
        website: initialData.website,
        industry: initialData.industry,
      });
    } else {
      reset({ name: "", website: "", industry: "" });
    }
  }, [open, initialData, reset]);

  async function onSubmit(values: FormValues) {
    try {
      const url = isEdit
        ? `/api/companies/${initialData?.id}`
        : "/api/companies";
      const response = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: values.name,
          website: values.website || null,
          industry: values.industry || null,
        }),
      });
      const json = await response.json();
      if (!response.ok) {
        toast.error(json?.error?.message ?? "Failed to save company.");
        return;
      }

      toast.success(isEdit ? "Company updated." : "Company created.");
      onOpenChange(false);
      onSaved();
    } catch {
      toast.error("Network error while saving company.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "Edit Company" : "Create New Company"}
          </DialogTitle>
          <DialogDescription>
            Store organization details to associate contacts, leads, and deals.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="company-name">Company name *</Label>
            <Input
              id="company-name"
              placeholder="Northstar Logistics"
              {...register("name")}
            />
            {errors.name && (
              <p className="text-xs text-rose-600">{errors.name.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="company-website">Website</Label>
            <Input
              id="company-website"
              placeholder="https://northstar.example.com"
              {...register("website")}
            />
            {errors.website && (
              <p className="text-xs text-rose-600">{errors.website.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="company-industry">Industry</Label>
            <Input
              id="company-industry"
              placeholder="Supply Chain & Freight"
              {...register("industry")}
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
                  : "Create Company"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
