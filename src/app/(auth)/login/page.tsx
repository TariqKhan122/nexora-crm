"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { NexoraLogo } from "@/components/shared/nexora-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid work email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = React.useState(false);
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  async function onSubmit(values: LoginFormValues) {
    setServerError(null);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      const payload = await response.json();
      if (!response.ok) {
        const message =
          payload?.error?.message ?? "Sign-in failed. Check your credentials.";
        setServerError(message);
        return;
      }

      toast.success(`Welcome back, ${payload.data.user.name}.`);
      const nextParam =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("next")
          : null;
      const safeNext =
        nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")
          ? nextParam
          : "/dashboard";
      router.push(safeNext);
      router.refresh();
    } catch {
      setServerError("Unable to connect to authentication server.");
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Brand Narrative Panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-slate-950 p-10 text-white lg:flex">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(79,70,229,0.22),transparent_55%)]" />
        <div className="relative z-10">
          <NexoraLogo variant="dark" />
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/25 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
            <Sparkles className="h-3.5 w-3.5" />
            Intelligent Sales Management
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white">
            Turn every customer conversation into closed revenue.
          </h1>
          <p className="text-sm leading-relaxed text-slate-300">
            NEXORA CRM unifies lead capture, deal pipeline progression, follow-up
            tasks, and Gemini-powered sales insights in a focused workspace built
            for high-velocity sales teams.
          </p>

          <div className="grid gap-3 pt-2">
            <div className="flex items-start gap-3 rounded-lg border border-slate-800 bg-slate-900/70 p-3.5">
              <TrendingUp className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />
              <div>
                <p className="text-xs font-semibold text-white">
                  Pipeline &amp; Stage Integrity
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  Full stage-change audit history, server-validated metrics, and
                  automated qualification follow-ups.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-lg border border-slate-800 bg-slate-900/70 p-3.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <div>
                <p className="text-xs font-semibold text-white">
                  Role-Based Access &amp; AI Guardrails
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  Strict Admin and Sales Representative ownership checks with
                  grounded, non-mutating Gemini AI assistance.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-xs text-slate-400">
          <span>NEXORA CRM Platform</span>
          <span>PostgreSQL + Session Auth</span>
        </div>
      </div>

      {/* Sign-In Form Panel */}
      <div className="flex flex-col justify-center bg-slate-50 px-6 py-12 sm:px-12">
        <div className="mx-auto w-full max-w-md space-y-6">
          <div className="lg:hidden">
            <NexoraLogo variant="light" />
          </div>

          <Card className="border-slate-200/90 shadow-sm">
            <CardHeader className="space-y-1.5">
              <CardTitle className="text-xl font-semibold text-slate-900">
                Sign in to your workspace
              </CardTitle>
              <CardDescription>
                Enter your organization credentials to access leads, deals, and
                follow-up tasks.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {serverError && (
                <div
                  role="alert"
                  className="mb-4 flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{serverError}</span>
                </div>
              )}

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                  <Label htmlFor="email">Work email</Label>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="name@company.com"
                    aria-invalid={Boolean(errors.email)}
                    {...register("email")}
                  />
                  {errors.email && (
                    <p className="text-xs text-rose-600">{errors.email.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password">Password</Label>
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                      <Lock className="h-3 w-3" />
                      HTTP-only session
                    </span>
                  </div>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      className="pr-10"
                      aria-invalid={Boolean(errors.password)}
                      {...register("password")}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {errors.password && (
                    <p className="text-xs text-rose-600">
                      {errors.password.message}
                    </p>
                  )}
                </div>

                <Button
                  type="submit"
                  className="w-full"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Signing in..." : "Sign in to NEXORA"}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </form>

              <div className="mt-5 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                <p className="font-medium text-slate-800">
                  Demo Environment Credentials
                </p>
                <p className="mt-0.5 text-slate-500">
                  Seeded demo accounts are configured via your local{" "}
                  <code className="rounded bg-slate-200/70 px-1 py-0.5 text-[11px]">
                    .env
                  </code>{" "}
                  and documented in{" "}
                  <code className="rounded bg-slate-200/70 px-1 py-0.5 text-[11px]">
                    README.md
                  </code>
                  .
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
