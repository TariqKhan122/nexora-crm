import Link from "next/link";
import {
  AlertCircle,
  Briefcase,
  CheckCircle2,
  Clock,
  DollarSign,
  Layers,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { KpiCard } from "@/components/shared/kpi-card";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils/format";

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Executive Overview"
        description="Real-time revenue, pipeline velocity, and follow-up execution metrics calculated from persisted CRM records."
        badge={<Badge variant="indigo">Phase 01 Shell</Badge>}
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link href="/leads">Manage Leads</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/ai-assistant">
                <Sparkles className="h-3.5 w-3.5" />
                AI Copilot
              </Link>
            </Button>
          </>
        }
      />

      {/* Core KPI Grid (All zeroed until Phase 02/06 PostgreSQL queries are wired — no fake statistics) */}
      <section aria-label="Key performance indicators">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            title="Total Leads"
            value={0}
            subtitle="Awaiting database records"
            icon={Users}
            tone="indigo"
          />
          <KpiCard
            title="New & Qualified"
            value="0 / 0"
            subtitle="New vs. Qualified leads"
            icon={TrendingUp}
            tone="emerald"
          />
          <KpiCard
            title="Open Pipeline Value"
            value={formatCurrency(0)}
            subtitle="0 open deals"
            icon={Briefcase}
            tone="indigo"
          />
          <KpiCard
            title="Won Revenue"
            value={formatCurrency(0)}
            subtitle="Selected date range"
            icon={DollarSign}
            tone="emerald"
          />
          <KpiCard
            title="Pending Tasks"
            value={0}
            subtitle="Scheduled follow-ups"
            icon={Clock}
            tone="amber"
          />
          <KpiCard
            title="Overdue Tasks"
            value={0}
            subtitle="Requires attention"
            icon={AlertCircle}
            tone="rose"
          />
          <KpiCard
            title="Open Deals"
            value={0}
            subtitle="Excludes Won & Lost"
            icon={Layers}
            tone="slate"
          />
          <KpiCard
            title="Closed Won Deals"
            value={0}
            subtitle="Persisted deal history"
            icon={CheckCircle2}
            tone="emerald"
          />
        </div>
      </section>

      {/* Analytics & Pipeline Workspace Placeholders */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Pipeline &amp; Revenue Analytics</CardTitle>
            <CardDescription>
              Recharts visualizations for revenue trend, leads by status, and
              pipeline distribution connect to PostgreSQL in Phase 06.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <EmptyState
              icon={TrendingUp}
              title="Database analytics awaiting Phase 02 &amp; Phase 06"
              description="Metrics are strictly computed from persisted PostgreSQL records with date-range and role-scope filtering—never hardcoded."
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Upcoming Follow-ups</CardTitle>
            <CardDescription>
              Tasks assigned to you and automated qualification follow-ups.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <EmptyState
              icon={Clock}
              title="No scheduled tasks yet"
              description="Once Tasks and Qualification Automation are connected, pending and overdue follow-ups appear here."
            />
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
