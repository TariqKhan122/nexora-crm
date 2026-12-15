import Link from "next/link";
import { redirect } from "next/navigation";
import { Sparkles, UserRoundSearch } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { getCurrentServerUser } from "@/lib/auth/session";
import { leadService } from "@/services/lead.service";

export default async function AiAssistantPage() {
  const user = await getCurrentServerUser();
  if (!user) redirect("/login");
  const result = await leadService.listLeads(user, { page: "1", pageSize: "8", sortBy: "updatedAt", sortOrder: "desc" });

  return <div className="space-y-6">
    <PageHeader title="AI Sales Copilot" description="Grounded lead briefings and editable sales email drafts, generated from records you are authorized to view." badge={<Badge variant="indigo">Gemini</Badge>} actions={<Button asChild size="sm" variant="outline"><Link href="/leads">Browse leads</Link></Button>} />
    <Card><CardHeader><CardTitle className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-indigo-600" />Choose a lead</CardTitle><CardDescription>Open a lead to generate a summary or draft an email. AI content is not saved and emails are never sent automatically.</CardDescription></CardHeader><CardContent>
      {result.items.length === 0 ? <EmptyState icon={UserRoundSearch} title="No accessible leads yet" description="Leads assigned to you will appear here." /> : <div className="divide-y divide-slate-100">{result.items.map((lead) => <div key={lead.id} className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"><div><p className="text-sm font-medium text-slate-900">{lead.fullName}</p><p className="text-xs text-slate-500">{lead.companyName ?? lead.company?.name ?? "No company recorded"} · {lead.status.replaceAll("_", " ")}</p></div><Button asChild size="sm" variant="outline"><Link href={`/leads/${lead.id}`}>Open lead copilot</Link></Button></div>)}</div>}
    </CardContent></Card>
    <p className="text-xs text-slate-500">AI suggestions may be inaccurate. Verify factual details against the CRM before using any generated content.</p>
  </div>;
}
