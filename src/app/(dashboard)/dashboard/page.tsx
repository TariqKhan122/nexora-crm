import { redirect } from "next/navigation";
import { getCurrentServerUser } from "@/lib/auth/session";
import { dashboardService } from "@/services/dashboard.service";
import { AnalyticsDashboard } from "@/components/dashboard/analytics-dashboard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function DashboardPage() {
  const user = await getCurrentServerUser();
  if (!user) redirect("/login");
  let initialData: Awaited<ReturnType<typeof dashboardService.getAnalytics>>;
  try {
    initialData = await dashboardService.getAnalytics(user, { range: "30d" });
  } catch {
    return <Card><CardHeader><CardTitle>Dashboard temporarily unavailable</CardTitle></CardHeader><CardContent><p className="text-sm text-slate-600">We couldn’t load analytics. Refresh this page to try again.</p></CardContent></Card>;
  }
  return <AnalyticsDashboard initialData={initialData} isAdmin={user.role === "ADMIN"} view="overview" />;
}
