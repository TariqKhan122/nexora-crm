import { redirect } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { UserManagementPanel } from "@/components/settings/user-management-panel";
import { getCurrentServerUser } from "@/lib/auth/session";
import { userRepository } from "@/repositories/user.repo";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const currentUser = await getCurrentServerUser();
  if (!currentUser) {
    redirect("/login");
  }

  const users =
    currentUser.role === "ADMIN" ? await userRepository.listAll() : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Workspace Settings"
        description="Manage sales representative access, user activation status, and role permissions."
        badge={
          <Badge variant="indigo">
            {currentUser.role === "ADMIN" ? "Admin Controls" : "Personal Seat"}
          </Badge>
        }
      />

      <UserManagementPanel
        currentUser={{
          id: currentUser.id,
          name: currentUser.name,
          email: currentUser.email,
          role: currentUser.role,
          isActive: currentUser.isActive,
          createdAt: currentUser.createdAt.toISOString(),
        }}
        initialUsers={users.map((u) => ({
          id: u.id,
          name: u.name,
          email: u.email,
          role: u.role,
          isActive: u.isActive,
          createdAt: u.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}
