import { cn } from "@/lib/utils/cn";

interface NexoraLogoProps {
  variant?: "dark" | "light";
  collapsed?: boolean;
  className?: string;
}

/**
 * NEXORA CRM brand emblem and wordmark.
 */
export function NexoraLogo({
  variant = "light",
  collapsed = false,
  className,
}: NexoraLogoProps) {
  const isDark = variant === "dark";

  return (
    <div className={cn("flex items-center gap-2.5 select-none", className)}>
      <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-600 to-blue-600 shadow-xs ring-1 ring-indigo-400/30">
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="text-white"
        >
          <path
            d="M4 17.5L10.5 6.5L14 12.5L20 6.5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M15.5 6.5H20V11"
            stroke="#A5B4FC"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="4" cy="17.5" r="2" fill="currentColor" />
        </svg>
      </div>
      {!collapsed && (
        <div className="flex items-baseline gap-1.5">
          <span
            className={cn(
              "text-base font-bold tracking-tight",
              isDark ? "text-white" : "text-slate-900"
            )}
          >
            NEXORA
          </span>
          <span
            className={cn(
              "rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
              isDark
                ? "bg-indigo-500/20 text-indigo-300 ring-1 ring-indigo-400/25"
                : "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200"
            )}
          >
            CRM
          </span>
        </div>
      )}
    </div>
  );
}
