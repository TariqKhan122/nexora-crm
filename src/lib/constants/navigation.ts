export type UserRole = "ADMIN" | "SALES_REP";

export interface NavItem {
  label: string;
  href: string;
  icon:
    | "dashboard"
    | "leads"
    | "deals"
    | "contacts"
    | "companies"
    | "tasks"
    | "activities"
    | "ai"
    | "reports"
    | "settings";
  roles?: UserRole[];
  badge?: string;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    title: "Overview",
    items: [
      {
        label: "Dashboard",
        href: "/dashboard",
        icon: "dashboard",
      },
    ],
  },
  {
    title: "Pipeline & CRM",
    items: [
      {
        label: "Leads",
        href: "/leads",
        icon: "leads",
      },
      {
        label: "Deals",
        href: "/deals",
        icon: "deals",
      },
      {
        label: "Contacts",
        href: "/contacts",
        icon: "contacts",
      },
      {
        label: "Companies",
        href: "/companies",
        icon: "companies",
      },
    ],
  },
  {
    title: "Execution",
    items: [
      {
        label: "Tasks",
        href: "/tasks",
        icon: "tasks",
      },
      {
        label: "Activities",
        href: "/activities",
        icon: "activities",
      },
    ],
  },
  {
    title: "Intelligence",
    items: [
      {
        label: "AI Copilot",
        href: "/ai-assistant",
        icon: "ai",
        badge: "Gemini",
      },
      {
        label: "Reports",
        href: "/reports",
        icon: "reports",
      },
    ],
  },
  {
    title: "Administration",
    items: [
      {
        label: "Settings",
        href: "/settings",
        icon: "settings",
      },
    ],
  },
];

export function filterNavGroupsByRole(role: UserRole): NavGroup[] {
  return NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter(
      (item) => !item.roles || item.roles.includes(role)
    ),
  })).filter((group) => group.items.length > 0);
}
