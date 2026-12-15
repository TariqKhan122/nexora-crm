"use client";

import { useState } from "react";
import { Check, Clipboard, LoaderCircle, RefreshCw, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { AiEmailDraftType, aiEmailDraftSchema, aiLeadSummarySchema } from "@/lib/validations/ai";
import type { z } from "zod";

type LeadSummary = z.infer<typeof aiLeadSummarySchema>;
type EmailDraft = z.infer<typeof aiEmailDraftSchema>;

const EMAIL_TYPES: Array<{ value: AiEmailDraftType; label: string }> = [
  { value: "INTRODUCTION", label: "Introduction" },
  { value: "FOLLOW_UP", label: "Follow-up" },
  { value: "MEETING_REQUEST", label: "Meeting request" },
  { value: "PROPOSAL_FOLLOW_UP", label: "Proposal / deal follow-up" },
];

export function LeadAiTools({ leadId, hasDeals }: { leadId: string; hasDeals: boolean }) {
  const [summary, setSummary] = useState<LeadSummary | null>(null);
  const [draft, setDraft] = useState<EmailDraft | null>(null);
  const [emailType, setEmailType] = useState<AiEmailDraftType>("INTRODUCTION");
  const [instructions, setInstructions] = useState("");
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [draftLoading, setDraftLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  async function post<T>(path: string, body: unknown): Promise<T> {
    const response = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const result = await response.json();
    if (!response.ok) throw new Error(result?.error?.message ?? "AI request failed. Please try again.");
    return result.data as T;
  }

  async function generateSummary() {
    setSummaryLoading(true); setError("");
    try {
      const result = await post<{ summary: LeadSummary }>(`/api/ai/leads/${encodeURIComponent(leadId)}/summary`, {});
      setSummary(result.summary);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not generate a summary."); }
    finally { setSummaryLoading(false); }
  }

  async function generateDraft() {
    setDraftLoading(true); setError(""); setCopied(false);
    try {
      const result = await post<{ draft: EmailDraft }>(`/api/ai/leads/${encodeURIComponent(leadId)}/email-draft`, { type: emailType, instructions });
      setDraft(result.draft);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not generate an email draft."); }
    finally { setDraftLoading(false); }
  }

  async function copyDraft() {
    if (!draft) return;
    try {
      await navigator.clipboard.writeText(`Subject: ${draft.subject}\n\n${draft.body}`);
      setCopied(true); setError("");
    } catch { setError("Clipboard access is unavailable. Select and copy the draft text manually."); }
  }

  return <Card className="border-indigo-100 bg-gradient-to-br from-white to-indigo-50/40">
    <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div><CardTitle className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-indigo-600" />AI sales assistant</CardTitle><CardDescription className="mt-1">Gemini uses this lead’s authorized CRM notes and related records. Review generated suggestions before acting.</CardDescription></div>
      <Button type="button" size="sm" variant="outline" onClick={() => void generateSummary()} disabled={summaryLoading}><RefreshCw className={`h-3.5 w-3.5 ${summaryLoading ? "animate-spin" : ""}`} />{summary ? "Regenerate summary" : "Generate summary"}</Button>
    </CardHeader>
    <CardContent className="space-y-5">
      {summaryLoading && <p className="flex items-center gap-2 text-sm text-slate-500"><LoaderCircle className="h-4 w-4 animate-spin" />Generating a grounded lead summary…</p>}
      {summary && <div className="grid gap-3 sm:grid-cols-2">
        <SummaryList title="Recorded facts" values={summary.facts} tone="indigo" />
        <SummaryList title="Potential opportunities · AI suggestions" values={summary.opportunities} tone="emerald" />
        <SummaryList title="Missing information" values={summary.missingInformation} tone="amber" />
        <SummaryList title="Suggested next actions · AI suggestions" values={summary.suggestedNextActions} tone="slate" />
      </div>}
      {!summary && !summaryLoading && <p className="rounded-md border border-dashed border-slate-200 bg-white/80 p-3 text-sm text-slate-500">Generate a concise briefing from this lead’s current CRM record. No summary is stored.</p>}
      <div className="border-t border-indigo-100 pt-4">
        <div className="mb-3"><h4 className="text-sm font-semibold text-slate-900">Email draft</h4><p className="mt-1 text-xs text-slate-500">Edit the subject and body before copying. This tool never sends email.</p></div>
        <div className="grid gap-3 md:grid-cols-[190px_1fr]">
          <div className="space-y-2"><Label htmlFor={`email-type-${leadId}`}>Email type</Label><Select value={emailType} onValueChange={(value) => setEmailType(value as AiEmailDraftType)}><SelectTrigger id={`email-type-${leadId}`}><SelectValue /></SelectTrigger><SelectContent>{EMAIL_TYPES.filter((item) => item.value !== "PROPOSAL_FOLLOW_UP" || hasDeals).map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-2"><Label htmlFor={`email-instructions-${leadId}`}>Optional instructions</Label><Input id={`email-instructions-${leadId}`} value={instructions} onChange={(event) => setInstructions(event.target.value.slice(0, 1000))} placeholder="Tone, focus, or a specific question to ask" maxLength={1000} /></div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2"><Button type="button" size="sm" onClick={() => void generateDraft()} disabled={draftLoading}><Sparkles className="h-3.5 w-3.5" />{draftLoading ? "Generating…" : draft ? "Regenerate draft" : "Generate email draft"}</Button>{draft && <Button type="button" size="sm" variant="outline" onClick={() => void copyDraft()}><Clipboard className="h-3.5 w-3.5" />{copied ? <><Check className="h-3.5 w-3.5" />Copied</> : "Copy final draft"}</Button>}</div>
        {draftLoading && <p className="mt-3 flex items-center gap-2 text-sm text-slate-500"><LoaderCircle className="h-4 w-4 animate-spin" />Drafting an editable email…</p>}
        {draft && <div className="mt-4 space-y-3 rounded-md border border-slate-200 bg-white p-3">
          <div className="space-y-1.5"><Label htmlFor={`draft-subject-${leadId}`}>Subject</Label><Input id={`draft-subject-${leadId}`} value={draft.subject} maxLength={180} onChange={(event) => setDraft({ ...draft, subject: event.target.value })} /></div>
          <div className="space-y-1.5"><Label htmlFor={`draft-body-${leadId}`}>Body</Label><Textarea id={`draft-body-${leadId}`} value={draft.body} maxLength={5000} rows={9} onChange={(event) => setDraft({ ...draft, body: event.target.value })} /></div>
        </div>}
      </div>
      {error && <p role="alert" className="rounded-md border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      <p className="text-[11px] leading-relaxed text-slate-500">AI-generated content may be incomplete or inaccurate. Facts above come from CRM records; opportunities and next actions are suggestions. Verify every detail. Drafts are not sent or saved.</p>
    </CardContent>
  </Card>;
}

function SummaryList({ title, values, tone }: { title: string; values: string[]; tone: "indigo" | "emerald" | "amber" | "slate" }) {
  const color = { indigo: "text-indigo-700", emerald: "text-emerald-700", amber: "text-amber-700", slate: "text-slate-700" }[tone];
  return <section className="rounded-md border border-slate-200 bg-white p-3"><div className="mb-2 flex items-center gap-2"><Badge variant="outline" className={color}>{title}</Badge></div>{values.length ? <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed text-slate-700">{values.map((value, index) => <li key={`${index}-${value.slice(0, 24)}`}>{value}</li>)}</ul> : <p className="text-xs text-slate-500">No information to report.</p>}</section>;
}
