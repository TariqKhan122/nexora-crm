"use client";

import * as React from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  CheckCircle2,
  Plus,
  Shield,
  UserCheck,
  UserPlus,
  UserX,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
import { formatDate } from "@/lib/utils/format";

export interface UserSummary {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "SALES_REP";
  isActive: boolean;
  createdAt: string;
}

interface UserManagementPanelProps {
  currentUser: UserSummary;
  initialUsers: UserSummary[];
}

const createRepSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters."),
  email: z.string().trim().email("Enter a valid email address."),
  password: z
    .string()
    .min(8, "Minimum 8 characters")
    .regex(/[A-Za-z]/, "Include at least one letter")
    .regex(/[0-9]/, "Include at least one number"),
  role: z.enum(["ADMIN", "SALES_REP"]),
});

type CreateRepForm = z.infer<typeof createRepSchema>;

export function UserManagementPanel({
  currentUser,
  initialUsers,
}: UserManagementPanelProps) {
  const [users, setUsers] = React.useState<UserSummary[]>(initialUsers);
  const [createOpen, setCreateOpen] = React.useState(false);
  const [pendingToggleUser, setPendingToggleUser] =
    React.useState<UserSummary | null>(null);
  const [toggling, setToggling] = React.useState(false);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateRepForm>({
    resolver: zodResolver(createRepSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      role: "SALES_REP",
    },
  });

  const selectedRole = useWatch({ control, name: "role" });

  async function onCreateUser(values: CreateRepForm) {
    try {
      const response = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const payload = await response.json();
      if (!response.ok) {
        toast.error(payload?.error?.message ?? "Failed to create user.");
        return;
      }
      setUsers((prev) => [payload.data.user, ...prev]);
      toast.success(`Created account for ${payload.data.user.name}.`);
      reset();
      setCreateOpen(false);
    } catch {
      toast.error("Network error while creating user.");
    }
  }

  async function handleConfirmStatusToggle() {
    if (!pendingToggleUser) return;
    setToggling(true);
    const nextActive = !pendingToggleUser.isActive;

    try {
      const response = await fetch(
        `/api/users/${pendingToggleUser.id}/status`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isActive: nextActive }),
        }
      );
      const payload = await response.json();
      if (!response.ok) {
        toast.error(payload?.error?.message ?? "Failed to update user status.");
        return;
      }

      setUsers((prev) =>
        prev.map((u) =>
          u.id === pendingToggleUser.id ? payload.data.user : u
        )
      );
      toast.success(
        `${pendingToggleUser.name} has been ${
          nextActive ? "activated" : "deactivated"
        }.`
      );
      setPendingToggleUser(null);
    } catch {
      toast.error("Network error while updating user status.");
    } finally {
      setToggling(false);
    }
  }

  if (currentUser.role !== "ADMIN") {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Shield className="h-4 w-4 text-indigo-600" />
            Your Account Profile
          </CardTitle>
          <CardDescription>
            You are signed in as a Sales Representative. User administration is
            restricted to workspace administrators.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <div>
            <p className="text-xs text-slate-500">Name</p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {currentUser.name}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Email</p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {currentUser.email}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Role &amp; Status</p>
            <div className="mt-1 flex items-center gap-2">
              <Badge variant="indigo">Sales Representative</Badge>
              <Badge variant="success">Active</Badge>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Team Members &amp; Roles</CardTitle>
            <CardDescription>
              Create sales representative seats and manage account activation.
              Deactivated users have their active sessions revoked immediately.
            </CardDescription>
          </div>

          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <UserPlus className="h-4 w-4" />
                Add Team Member
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create Sales Team User</DialogTitle>
                <DialogDescription>
                  Provision a new Sales Representative or Administrator account.
                </DialogDescription>
              </DialogHeader>
              <form
                onSubmit={handleSubmit(onCreateUser)}
                className="space-y-4"
                noValidate
              >
                <div className="space-y-1.5">
                  <Label htmlFor="new-user-name">Full name</Label>
                  <Input
                    id="new-user-name"
                    placeholder="Jordan Blake"
                    {...register("name")}
                  />
                  {errors.name && (
                    <p className="text-xs text-rose-600">{errors.name.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="new-user-email">Work email</Label>
                  <Input
                    id="new-user-email"
                    type="email"
                    placeholder="jordan.blake@nexoracrm.dev"
                    {...register("email")}
                  />
                  {errors.email && (
                    <p className="text-xs text-rose-600">
                      {errors.email.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="new-user-password">Initial password</Label>
                  <Input
                    id="new-user-password"
                    type="password"
                    placeholder="Minimum 8 chars with letter & number"
                    {...register("password")}
                  />
                  {errors.password && (
                    <p className="text-xs text-rose-600">
                      {errors.password.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label>Role</Label>
                  <Select
                    value={selectedRole}
                    onValueChange={(value) =>
                      setValue("role", value as "ADMIN" | "SALES_REP")
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="SALES_REP">
                        Sales Representative
                      </SelectItem>
                      <SelectItem value="ADMIN">Administrator</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setCreateOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isSubmitting}>
                    <Plus className="h-4 w-4" />
                    {isSubmitting ? "Creating..." : "Create Account"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </CardHeader>

        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((user) => {
                const isSelf = user.id === currentUser.id;
                return (
                  <TableRow key={user.id}>
                    <TableCell>
                      <div>
                        <p className="font-medium text-slate-900">
                          {user.name}{" "}
                          {isSelf && (
                            <span className="text-xs font-normal text-slate-400">
                              (You)
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500">{user.email}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={user.role === "ADMIN" ? "indigo" : "outline"}
                      >
                        {user.role === "ADMIN"
                          ? "Administrator"
                          : "Sales Rep"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {user.isActive ? (
                        <Badge variant="success">
                          <CheckCircle2 className="h-3 w-3" />
                          Active
                        </Badge>
                      ) : (
                        <Badge variant="danger">Inactive</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-slate-500">
                      {formatDate(user.createdAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        variant={user.isActive ? "outline" : "secondary"}
                        size="sm"
                        disabled={isSelf}
                        onClick={() => setPendingToggleUser(user)}
                      >
                        {user.isActive ? (
                          <>
                            <UserX className="h-3.5 w-3.5 text-rose-600" />
                            Deactivate
                          </>
                        ) : (
                          <>
                            <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                            Activate
                          </>
                        )}
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(pendingToggleUser)}
        onOpenChange={(open) => {
          if (!open) setPendingToggleUser(null);
        }}
        title={
          pendingToggleUser?.isActive
            ? `Deactivate ${pendingToggleUser.name}?`
            : `Activate ${pendingToggleUser?.name ?? "user"}?`
        }
        description={
          pendingToggleUser?.isActive
            ? "Deactivating this account immediately terminates all active sessions and prevents sign-in until reactivated."
            : "This user will regain permission to sign in and access their assigned CRM records."
        }
        confirmLabel={
          pendingToggleUser?.isActive ? "Deactivate User" : "Activate User"
        }
        variant={pendingToggleUser?.isActive ? "destructive" : "default"}
        loading={toggling}
        onConfirm={handleConfirmStatusToggle}
      />
    </div>
  );
}
