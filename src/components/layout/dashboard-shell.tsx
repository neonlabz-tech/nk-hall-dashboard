"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  CalendarCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { SIDEBAR_NAV_ITEMS, type NavItem } from "@/config/navigation";
import { roleDisplayLabel } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { SessionUser } from "@/types";
import { useToast } from "@/components/ui/toast";

const ICON_MAP: Record<NavItem["icon"], React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  CalendarCheck,
  Users,
  UserCog,
  CreditCard,
  BarChart3,
  Settings,
};

const PAGE_TITLES: Record<string, { title: string; subtitle: string }> = {
  "/": {
    title: "Dashboard Overview",
    subtitle: "Daily bookings, NK1 & NK2 hall availability, and payment summary",
  },
  "/bookings": {
    title: "Booking Management",
    subtitle: "Create, edit, filter, and track hall reservations across NK1 and NK2",
  },
  "/customers": {
    title: "Customer Management",
    subtitle: "Manage client profiles, contact numbers, and complete event histories",
  },
  "/staffs": {
    title: "Staff Management",
    subtitle: "Manage hall workers, salary rates, event assignments, and PDF payment reports",
  },
  "/finance": {
    title: "Finance Management",
    subtitle: "Booking income, staff salaries, hall expenses, and net profit",
  },
  "/payments": {
    title: "Finance Management",
    subtitle: "Booking income, staff salaries, hall expenses, and net profit",
  },
  "/analytics": {
    title: "Analytics & Reports",
    subtitle: "Real payment collections, hall utilization, event trends, and exports",
  },
  "/settings": {
    title: "Super Admin Settings",
    subtitle: "Manage admin accounts and system activity audit logs",
  },
};

export function DashboardShell({
  user,
  children,
}: {
  user: SessionUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { showToast } = useToast();
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = React.useState(false);
  const [loggingOut, setLoggingOut] = React.useState(false);
  const profileMenuRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!profileMenuOpen) return;
    function handleOutsideClick(e: MouseEvent) {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(e.target as Node)
      ) {
        setProfileMenuOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setProfileMenuOpen(false);
    }
    document.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [profileMenuOpen]);

  const mainNav = SIDEBAR_NAV_ITEMS.filter(
    (item) =>
      item.section === "main" &&
      (user.role === "super_admin" || user.allowedPages.includes(item.key))
  );
  const adminNav = SIDEBAR_NAV_ITEMS.filter(
    (item) =>
      item.section === "admin" &&
      item.roles.includes(user.role) &&
      user.allowedPages.includes(item.key)
  );

  const currentPage = PAGE_TITLES[pathname] ?? {
    title: "NK Wedding Hall",
    subtitle: "Booking Management Dashboard",
  };

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      showToast("Signed out successfully.", "info");
      window.location.assign("/login");
    } catch {
      showToast("Unable to sign out. Please try again.", "error");
    } finally {
      setLoggingOut(false);
    }
  }

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col bg-gradient-to-b from-[#6B0A14] via-[#2E060B] to-black text-white">
      {/* Brand Header */}
      <div
        className={cn(
          "flex h-16 items-center border-b border-white/10",
          collapsed && !isMobile
            ? "justify-center gap-1 px-2"
            : "justify-between px-4"
        )}
      >
        <Link
          href="/"
          className={cn(
            "flex items-center gap-3",
            collapsed && !isMobile ? "shrink-0" : "min-w-0 overflow-hidden"
          )}
          onClick={() => isMobile && setMobileOpen(false)}
        >
          <div
            className={cn(
              "relative flex shrink-0 items-center justify-center rounded-lg bg-white p-0.5 shadow-sm",
              collapsed && !isMobile ? "h-8 w-8" : "h-10 w-10"
            )}
          >
            <Image
              src="/images/nk-logo.png"
              alt="NK Function Hall Logo"
              width={36}
              height={36}
              priority
              className={cn(
                "rounded-md object-contain",
                collapsed && !isMobile ? "h-7 w-7" : "h-9 w-9"
              )}
            />
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold tracking-wide text-white">
                NK Function Hall
              </p>
              <p className="truncate text-[11px] text-[#C8A24E]">
                Admin Dashboard
              </p>
            </div>
          )}
        </Link>

        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className={cn(
              "hidden shrink-0 rounded-lg text-slate-300 transition-colors hover:bg-white/10 hover:text-white lg:inline-flex cursor-pointer",
              collapsed ? "p-1" : "p-1.5"
            )}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        <div>
          {(!collapsed || isMobile) && (
            <p className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
              Main Menu
            </p>
          )}
          <ul className="space-y-1">
            {mainNav.map((item) => {
              const Icon = ICON_MAP[item.icon];
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);

              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => isMobile && setMobileOpen(false)}
                    title={collapsed && !isMobile ? item.label : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-white/12 text-white ring-1 ring-[#C8A24E]/45"
                        : "text-slate-300 hover:bg-white/6 hover:text-white",
                      collapsed && !isMobile && "justify-center px-2"
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-4 w-4 shrink-0",
                        isActive ? "text-[#C8A24E]" : "text-slate-400"
                      )}
                    />
                    {(!collapsed || isMobile) && <span>{item.label}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        {adminNav.length > 0 && (
          <div>
            {(!collapsed || isMobile) && (
              <p className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-[#C8A24E]/80 uppercase">
                Super Admin
              </p>
            )}
            <ul className="space-y-1">
              {adminNav.map((item) => {
                const Icon = ICON_MAP[item.icon];
                const isActive = pathname.startsWith(item.href);

                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => isMobile && setMobileOpen(false)}
                      title={collapsed && !isMobile ? item.label : undefined}
                      className={cn(
                        "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                        isActive
                          ? "bg-white/12 text-white ring-1 ring-[#C8A24E]/45"
                          : "text-slate-300 hover:bg-white/6 hover:text-white",
                        collapsed && !isMobile && "justify-center px-2"
                      )}
                    >
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          isActive ? "text-[#C8A24E]" : "text-slate-400"
                        )}
                      />
                      {(!collapsed || isMobile) && <span>{item.label}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </nav>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#e6edf5]">
      {/* Desktop Fixed Left Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden border-r border-slate-400/60 transition-all duration-200 lg:block",
          collapsed ? "w-[74px]" : "w-64"
        )}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#0F2942]/50 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="h-full w-64 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div
        className={cn(
          "flex min-h-screen min-w-0 flex-1 flex-col transition-all duration-200",
          collapsed ? "lg:pl-[74px]" : "lg:pl-64"
        )}
      >
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-300 bg-white/95 px-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] backdrop-blur-sm sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold text-[#0F2942] sm:text-lg">
                {currentPage.title}
              </h1>
              <p className="hidden truncate text-xs text-slate-500 sm:block">
                {currentPage.subtitle}
              </p>
            </div>
          </div>

          <div className="relative shrink-0" ref={profileMenuRef}>
            <button
              type="button"
              onClick={() => setProfileMenuOpen((prev) => !prev)}
              aria-expanded={profileMenuOpen}
              aria-haspopup="menu"
              className="flex items-center gap-2.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-left transition-colors hover:bg-slate-50 cursor-pointer"
            >
              <div className="min-w-0">
                <p className="max-w-[120px] truncate text-xs font-semibold leading-tight text-slate-900 sm:max-w-none">
                  {user.name}
                </p>
                <p className="text-[11px] leading-tight text-slate-500">
                  {roleDisplayLabel(user.role)}
                </p>
              </div>
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 text-slate-400 transition-transform duration-150",
                  profileMenuOpen && "rotate-180"
                )}
              />
            </button>

            {profileMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-52 overflow-hidden rounded-xl border border-slate-300 bg-white py-1 shadow-lg"
              >
                <div className="border-b border-slate-200 px-3.5 py-2.5">
                  <p className="truncate text-xs font-semibold text-slate-900">
                    {user.name}
                  </p>
                  <p className="truncate text-[11px] text-slate-500">
                    {user.email}
                  </p>
                </div>
                <div className="p-1">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    disabled={loggingOut}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50 cursor-pointer disabled:opacity-50"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>{loggingOut ? "Signing out..." : "Logout"}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
