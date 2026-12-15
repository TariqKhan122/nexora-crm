import { redirect } from "next/navigation";
import { getCurrentServerUser } from "@/lib/auth/session";
import { activityService } from "@/services/activity.service";
import { ActivitiesDirectory } from "@/components/activities/activities-directory";

export const dynamic = "force-dynamic";

export default async function ActivitiesPage() {
  const user = await getCurrentServerUser();
  if (!user) redirect("/login");
  const result = await activityService.listActivities(user, { page: "1", pageSize: "20" });
  return <ActivitiesDirectory
    initialPagination={result.pagination}
    initialItems={result.items.map((item) => ({
      id: item.id,
      type: item.type,
      content: item.content,
      createdAt: item.createdAt.toISOString(),
      createdBy: item.createdBy,
      lead: item.lead,
      contact: item.contact,
      deal: item.deal,
    }))}
  />;
}
