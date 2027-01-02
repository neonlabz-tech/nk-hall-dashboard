import type { PagePermissionKey, UserRole } from "@/types";

export interface NavItem {
  key: PagePermissionKey;
  label: string;
  description: string;
  href: string;
  icon:
    | "LayoutDashboard"
    | "CalendarCheck"
    | "Users"
    | "UserCog"
    | "CreditCard"
    | "BarChart3"
    | "Settings";
  roles: UserRole[];
  section: "main" | "admin";
}

export const SIDEBAR_NAV_ITEMS: NavItem[] = [
  {
    key: "overview",
    label: "Overview",
    description: "KPIs, availability search, NK1 & NK2 calendars",
    href: "/",
    icon: "LayoutDashboard",
    roles: ["super_admin", "admin_owner"],
    section: "main",
  },
  {
    key: "bookings",
    label: "Bookings",
    description: "Create, edit, filter, and cancel hall bookings",
    href: "/bookings",
    icon: "CalendarCheck",
    roles: ["super_admin", "admin_owner"],
    section: "main",
  },
  {
    key: "customers",
    label: "Customers",
    description: "Customer directory and event/payment histories",
    href: "/customers",
    icon: "Users",
    roles: ["super_admin", "admin_owner"],
    section: "main",
  },
  {
    key: "staffs",
    label: "Staffs",
    description: "Hall staff directory, salary rates, and payment reports",
    href: "/staffs",
    icon: "UserCog",
    roles: ["super_admin", "admin_owner"],
    section: "main",
  },
  {
    key: "payments",
    label: "Finance",
    description: "Booking income, staff salaries, expenses, and net profit",
    href: "/finance",
    icon: "CreditCard",
    roles: ["super_admin", "admin_owner"],
    section: "main",
  },
  {
    key: "analytics",
    label: "Analytics",
    description: "Revenue charts, hall comparison, and report exports",
    href: "/analytics",
    icon: "BarChart3",
    roles: ["super_admin", "admin_owner"],
    section: "main",
  },
  {
    key: "settings",
    label: "Settings",
    description: "Staff accounts, Tamil form configs, and audit logs",
    href: "/settings",
    icon: "Settings",
    roles: ["super_admin"],
    section: "admin",
  },
];

export function getDefaultPagesForRole(role: UserRole): PagePermissionKey[] {
  if (role === "super_admin") {
    return [
      "overview",
      "bookings",
      "customers",
      "staffs",
      "payments",
      "analytics",
      "settings",
    ];
  }
  return ["overview", "bookings", "customers", "staffs", "payments", "analytics"];
}

export function getFirstAllowedHref(allowedPages: PagePermissionKey[]): string {
  const first = SIDEBAR_NAV_ITEMS.find((item) =>
    allowedPages.includes(item.key)
  );
  return first?.href ?? "/";
}
