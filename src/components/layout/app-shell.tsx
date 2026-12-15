"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { NexoraLogo } from "@/components/shared/nexora-logo";
import { SidebarNav } from "@/components/layout/sidebar-nav";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { UserRole } from "@/lib/constants/navigation";
import { formatDateTime, getInitials } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

export interface ShellUser {
  name: string;
  email: string;
  role: UserRole;
}

interface AppShellProps {
  user?: ShellUser;
  children: React.ReactNode;
}

interface ShellNotification {
  id: string;
  type: string;
  title: string;
  message: string;
  linkUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

const DEFAULT_SHELL_USER: ShellUser = {
  name: "Workspace Setup",
  email: "admin@nexoracrm.dev",
  role: "ADMIN",
};

export function AppShell({
  user = DEFAULT_SHELL_USER,
  children,
}: AppShellProps) {
  const router = useRouter();
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [notifications, setNotifications] = React.useState<ShellNotification[]>([]);
  const [unreadNotifications, setUnreadNotifications] = React.useState(0);
  const [notificationsLoading, setNotificationsLoading] = React.useState(false);
  const [notificationsError, setNotificationsError] = React.useState("");

  function handleQuickSearch(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) return;
    router.push(`/leads?search=${encodeURIComponent(trimmed)}`);
  }

  async function loadNotifications() {
    setNotificationsLoading(true);
    setNotificationsError("");
    try {
      const response = await fetch("/api/notifications", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result?.error?.message ?? "Could not load notifications.");
      setNotifications(result.data.notifications as ShellNotification[]);
      setUnreadNotifications(result.data.unreadCount as number);
    } catch (error) {
      setNotificationsError(error instanceof Error ? error.message : "Could not load notifications.");
    } finally {
      setNotificationsLoading(false);
    }
  }

  async function openNotification(notification: ShellNotification) {
    if (!notification.isRead) {
      try {
        const response = await fetch(`/api/notifications/${encodeURIComponent(notification.id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isRead: true }),
        });
        if (!response.ok) throw new Error("Could not mark notification as read.");
        setNotifications((current) => current.map((item) => item.id === notification.id ? { ...item, isRead: true } : item));
        setUnreadNotifications((count) => Math.max(0, count - 1));
      } catch {
        toast.error("Could not update notification status.");
      }
    }
    const href = notification.linkUrl?.startsWith("/") && !notification.linkUrl.startsWith("//") ? notification.linkUrl : null;
    if (href) router.push(href);
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden lg:flex lg:flex-col lg:shrink-0 bg-slate-950 text-slate-100 border-r border-slate-800/80 transition-[width] duration-200",
          collapsed ? "lg:w-[70px]" : "lg:w-64"
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-800/80 px-4">
          <Link href="/dashboard" className="focus:outline-none">
            <NexoraLogo variant="dark" collapsed={collapsed} />
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        <SidebarNav role={user.role} collapsed={collapsed} />

        <div className="border-t border-slate-800/80 p-3">
          <div
            className={cn(
              "flex items-center gap-2.5 rounded-md bg-slate-900/80 px-2.5 py-2",
              collapsed && "justify-center px-0"
            )}
          >
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-indigo-600/20 text-xs font-semibold text-indigo-300 ring-1 ring-indigo-500/30">
              <ShieldCheck className="h-3.5 w-3.5" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-slate-200">
                  NEXORA Sales OS
                </p>
                <p className="truncate text-[11px] text-slate-400">
                  {user.role === "ADMIN" ? "Admin Workspace" : "Sales Rep Seat"}
                </p>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-64 flex-col bg-slate-950 text-slate-100 shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-slate-800 px-4">
              <Link href="/dashboard" onClick={() => setMobileOpen(false)}>
                <NexoraLogo variant="dark" />
              </Link>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileOpen(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <SidebarNav
              role={user.role}
              onNavigate={() => setMobileOpen(false)}
            />
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="lg:hidden"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </Button>

            <form
              onSubmit={handleQuickSearch}
              className="relative hidden w-72 sm:block md:w-80"
            >
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search leads by name or email..."
                aria-label="Quick search leads"
                className="h-9 w-full rounded-md border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </form>
          </div>

          <div className="flex items-center gap-2.5">
            <DropdownMenu onOpenChange={(open) => { if (open) void loadNotifications(); }}>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={unreadNotifications ? `Notifications, ${unreadNotifications} unread` : "Notifications"}
                  className="relative"
                >
                  <Bell className="h-4 w-4 text-slate-600" />
                  {unreadNotifications > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-semibold text-white">{unreadNotifications > 9 ? "9+" : unreadNotifications}</span>}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-[min(22rem,calc(100vw-2rem))] p-3">
                <DropdownMenuLabel className="px-0 pt-0">
                  Notifications {unreadNotifications > 0 && <span className="ml-1 text-indigo-600">({unreadNotifications} unread)</span>}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {notificationsLoading ? <p className="py-4 text-center text-xs text-slate-500">Loading notifications…</p>
                  : notificationsError ? <p role="alert" className="py-4 text-center text-xs text-rose-700">{notificationsError}</p>
                    : notifications.length === 0 ? <p className="py-4 text-center text-xs text-slate-500">No notifications yet.</p>
                      : <div className="max-h-[min(65vh,28rem)] overflow-y-auto">{notifications.map((notification) => <DropdownMenuItem key={notification.id} onSelect={() => void openNotification(notification)} className="items-start whitespace-normal py-2.5">
                        <span className="flex w-full gap-2"><span aria-hidden="true" className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${notification.isRead ? "bg-slate-200" : "bg-indigo-600"}`} /><span className="min-w-0"><span className="block text-xs font-semibold text-slate-800">{notification.title}</span><span className="mt-0.5 block text-xs leading-relaxed text-slate-600">{notification.message}</span><span className="mt-1 block text-[10px] text-slate-400">{formatDateTime(notification.createdAt)}</span></span></span>
                      </DropdownMenuItem>)}</div>}
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="flex items-center gap-2.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-left transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                >
                  <div className="flex h-7 w-7 items-center justify-center rounded-md bg-indigo-600 text-xs font-semibold text-white">
                    {getInitials(user.name)}
                  </div>
                  <div className="hidden sm:block">
                    <p className="text-xs font-semibold leading-none text-slate-900">
                      {user.name}
                    </p>
                    <p className="mt-1 text-[11px] leading-none text-slate-500">
                      {user.role === "ADMIN" ? "Administrator" : "Sales Rep"}
                    </p>
                  </div>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-slate-900">
                      {user.name}
                    </p>
                    <p className="text-[11px] font-normal text-slate-500">
                      {user.email}
                    </p>
                    <Badge variant="indigo" className="mt-1">
                      {user.role === "ADMIN" ? "Admin" : "Sales Representative"}
                    </Badge>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/settings">
                    <Settings className="h-4 w-4 text-slate-500" />
                    Workspace Settings
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={async () => {
                    try {
                      await fetch("/api/auth/logout", { method: "POST" });
                      toast.success("Signed out successfully.");
                    } catch {
                      toast.error("Could not reach server to end session.");
                    } finally {
                      router.push("/login");
                      router.refresh();
                    }
                  }}
                >
                  <LogOut className="h-4 w-4 text-slate-500" />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
