"use client";

import * as React from "react";
import {
  Activity,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  Lock,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
} from "lucide-react";
import {
  getDefaultPagesForRole,
  SIDEBAR_NAV_ITEMS,
} from "@/config/navigation";
import { formatDateTime, roleDisplayLabel } from "@/lib/format";
import { isValidEmail } from "@/lib/validation";
import type {
  ActivityLog,
  PagePermissionKey,
  UserRole,
} from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Modal } from "@/components/ui/modal";
import { PaginationBar, paginateItems } from "@/components/ui/pagination";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";

interface SafeUser {
  id: string;
  name: string;
  username: string;
  email: string;
  role: UserRole;
  allowedPages: PagePermissionKey[];
  active: boolean;
  createdAt: string;
  lastLoginAt?: string;
}

export function SettingsView({ currentUserId }: { currentUserId?: string }) {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = React.useState<"users" | "logs">(
    "users"
  );

  const [users, setUsers] = React.useState<SafeUser[]>([]);
  const [logs, setLogs] = React.useState<ActivityLog[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [usersPage, setUsersPage] = React.useState(1);

  // Activity Log Filters
  const [logUserFilter, setLogUserFilter] = React.useState("");
  const [logModuleFilter, setLogModuleFilter] = React.useState("");
  const [logDateRange, setLogDateRange] = React.useState<
    "all" | "today" | "this_month" | "custom"
  >("all");
  const [logCustomStart, setLogCustomStart] = React.useState("");
  const [logCustomEnd, setLogCustomEnd] = React.useState("");

  const logActors = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const l of logs) {
      map.set(l.actorId || l.actorName, l.actorName);
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [logs]);

  const logModules = React.useMemo(() => {
    return Array.from(new Set(logs.map((l) => l.module))).sort();
  }, [logs]);

  const filteredLogs = React.useMemo(() => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const todayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    const monthPrefix = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;

    return logs.filter((l) => {
      if (logUserFilter && (l.actorId || l.actorName) !== logUserFilter) {
        return false;
      }
      if (logModuleFilter && l.module !== logModuleFilter) {
        return false;
      }
      const logIsoDate = (l.timestamp || "").slice(0, 10);
      if (logDateRange === "today" && logIsoDate !== todayStr) return false;
      if (logDateRange === "this_month" && !logIsoDate.startsWith(monthPrefix))
        return false;
      if (logDateRange === "custom" && logCustomStart && logCustomEnd) {
        if (logIsoDate < logCustomStart || logIsoDate > logCustomEnd)
          return false;
      }
      return true;
    });
  }, [logs, logUserFilter, logModuleFilter, logDateRange, logCustomStart, logCustomEnd]);

  async function handleExportLogsPDF() {
    const { exportActivityLogsToPDF } = await import("@/lib/export");
    const dateRangeLabel =
      logDateRange === "today"
        ? "Today"
        : logDateRange === "this_month"
          ? "This Month"
          : logDateRange === "custom" && logCustomStart && logCustomEnd
            ? `${logCustomStart} to ${logCustomEnd}`
            : "All Time";
    const userFilterLabel = logUserFilter
      ? logActors.find((a) => a.id === logUserFilter)?.name || logUserFilter
      : "All Users";
    const moduleFilterLabel = logModuleFilter || "All Modules";

    await exportActivityLogsToPDF({
      dateRangeLabel,
      userFilterLabel,
      moduleFilterLabel,
      logs: filteredLogs.map((l) => {
        const dt = new Date(l.timestamp);
        const valid = !Number.isNaN(dt.getTime());
        const dateStr = valid
          ? dt.toLocaleDateString("en-GB", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            })
          : l.timestamp.slice(0, 10);
        const timeStr = valid
          ? dt.toLocaleTimeString("en-GB", {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
              hour12: true,
            })
          : "-";
        return {
          id: l.id,
          actorId: l.actorId,
          actorName: l.actorName,
          actorRole: roleDisplayLabel(l.actorRole),
          module: l.module,
          action: l.action,
          targetId: l.targetId || "-",
          details: l.details,
          dateStr,
          timeStr,
          timestamp: l.timestamp,
        };
      }),
    });
    showToast("Activity logs PDF downloaded.", "success");
  }

  const { paginatedItems: paginatedUsers, safePage: safeUsersPage } =
    React.useMemo(() => paginateItems(users, usersPage), [users, usersPage]);

  // Add Staff / Admin Modal
  const [userModalOpen, setUserModalOpen] = React.useState(false);
  const [newUser, setNewUser] = React.useState<{
    name: string;
    username: string;
    email: string;
    password: string;
    role: UserRole;
    allowedPages: PagePermissionKey[];
  }>({
    name: "",
    username: "",
    email: "",
    password: "",
    role: "admin_owner",
    allowedPages: getDefaultPagesForRole("admin_owner"),
  });
  const [savingUser, setSavingUser] = React.useState(false);
  const [showNewPassword, setShowNewPassword] = React.useState(false);

  // Edit Existing Staff Page Access Modal
  const [editingAccessUser, setEditingAccessUser] =
    React.useState<SafeUser | null>(null);
  const [editingPages, setEditingPages] = React.useState<PagePermissionKey[]>(
    []
  );
  const [savingAccess, setSavingAccess] = React.useState(false);

  // Edit Account (Name / Username / Email / Role / Password) Modal
  const [editingAccount, setEditingAccount] = React.useState<SafeUser | null>(
    null
  );
  const [editName, setEditName] = React.useState("");
  const [editUsername, setEditUsername] = React.useState("");
  const [editEmail, setEditEmail] = React.useState("");
  const [editRole, setEditRole] = React.useState<UserRole>("admin_owner");
  const [editPassword, setEditPassword] = React.useState("");
  const [editConfirmPassword, setEditConfirmPassword] = React.useState("");
  const [showEditPassword, setShowEditPassword] = React.useState(false);
  const [editError, setEditError] = React.useState("");
  const [savingAccount, setSavingAccount] = React.useState(false);

  // Delete Account Confirm
  const [deleteTargetUser, setDeleteTargetUser] =
    React.useState<SafeUser | null>(null);
  const [deletingAccount, setDeletingAccount] = React.useState(false);

  function isMainSuperAdminAccount(u: SafeUser): boolean {
    return u.id === "USR-001" || u.username.toLowerCase() === "superadmin";
  }

  function isProtectedAccount(u: SafeUser): boolean {
    return u.id === currentUserId || isMainSuperAdminAccount(u);
  }

  function openEditAccountModal(u: SafeUser) {
    setEditingAccount(u);
    setEditName(u.name);
    setEditUsername(u.username);
    setEditEmail(u.email);
    setEditRole(u.role);
    setEditPassword("");
    setEditConfirmPassword("");
    setShowEditPassword(false);
    setEditError("");
  }

  async function handleSaveAccount(e: React.FormEvent) {
    e.preventDefault();
    if (!editingAccount) return;
    setEditError("");

    if (!editName.trim()) {
      setEditError("Full name is required.");
      return;
    }
    if (!editUsername.trim() || editUsername.trim().length < 3) {
      setEditError("Username must be at least 3 characters.");
      return;
    }
    if (/\s/.test(editUsername.trim())) {
      setEditError("Username cannot contain spaces.");
      return;
    }
    if (!isValidEmail(editEmail)) {
      setEditError("Please enter a valid email address.");
      return;
    }
    if (editPassword || editConfirmPassword) {
      if (editPassword.length < 6) {
        setEditError("New password must be at least 6 characters.");
        return;
      }
      if (editPassword !== editConfirmPassword) {
        setEditError("New password and confirm password do not match.");
        return;
      }
    }

    setSavingAccount(true);
    try {
      const res = await fetch("/api/settings/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingAccount.id,
          name: editName.trim(),
          username: editUsername.trim().toLowerCase(),
          email: editEmail.trim().toLowerCase(),
          role: editRole,
          ...(editPassword ? { password: editPassword } : {}),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setEditError(data.error || "Failed to update account.");
        return;
      }
      showToast(
        editPassword
          ? `Account & password updated for ${editName.trim()}.`
          : `Account updated for ${editName.trim()}.`,
        "success"
      );
      setEditingAccount(null);
      await loadAll();
    } catch {
      setEditError("Network error while updating account.");
    } finally {
      setSavingAccount(false);
    }
  }

  async function handleDeleteUser() {
    if (!deleteTargetUser) return;
    setDeletingAccount(true);
    try {
      const res = await fetch(
        `/api/settings/users?id=${encodeURIComponent(deleteTargetUser.id)}`,
        { method: "DELETE" }
      );
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast(data.error || "Failed to remove account.", "error");
        return;
      }
      showToast(`Removed account ${deleteTargetUser.name}.`, "info");
      setDeleteTargetUser(null);
      await loadAll();
    } finally {
      setDeletingAccount(false);
    }
  }

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    try {
      const [uRes, lRes] = await Promise.all([
        fetch("/api/settings/users"),
        fetch("/api/settings/activity-logs"),
      ]);
      if (uRes.ok) {
        const uData = (await uRes.json()) as { users: SafeUser[] };
        setUsers(uData.users);
      } else {
        showToast("Failed to load staff accounts.", "error");
      }
      if (lRes.ok) {
        const lData = (await lRes.json()) as { logs: ActivityLog[] };
        setLogs(lData.logs);
      }
    } catch {
      showToast("Network or database error while loading settings.", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  React.useEffect(() => {
    loadAll();
  }, [loadAll]);

  function toggleNewUserPage(page: PagePermissionKey) {
    setNewUser((prev) => {
      const exists = prev.allowedPages.includes(page);
      const next = exists
        ? prev.allowedPages.filter((p) => p !== page)
        : [...prev.allowedPages, page];
      return { ...prev, allowedPages: next };
    });
  }

  function toggleEditingPage(page: PagePermissionKey) {
    setEditingPages((prev) =>
      prev.includes(page) ? prev.filter((p) => p !== page) : [...prev, page]
    );
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    if (!isValidEmail(newUser.email)) {
      showToast("Please enter a valid email address.", "error");
      return;
    }
    if (newUser.allowedPages.length === 0) {
      showToast("Select at least one dashboard page for this staff member.", "error");
      return;
    }
    setSavingUser(true);
    try {
      const res = await fetch("/api/settings/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newUser),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast(data.error || "Failed to create account.", "error");
        return;
      }
      showToast("Staff account created with selected page permissions.", "success");
      setUserModalOpen(false);
      setNewUser({
        name: "",
        username: "",
        email: "",
        password: "",
        role: "admin_owner",
        allowedPages: getDefaultPagesForRole("admin_owner"),
      });
      loadAll();
    } finally {
      setSavingUser(false);
    }
  }

  async function handleSaveEditedAccess(e: React.FormEvent) {
    e.preventDefault();
    if (!editingAccessUser) return;
    if (editingPages.length === 0) {
      showToast("At least one page permission must be checked.", "error");
      return;
    }
    setSavingAccess(true);
    try {
      const res = await fetch("/api/settings/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingAccessUser.id,
          allowedPages: editingPages,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast(data.error || "Failed to update page permissions.", "error");
        return;
      }
      showToast(
        `Updated page permissions for ${editingAccessUser.name}.`,
        "success"
      );
      setEditingAccessUser(null);
      loadAll();
    } finally {
      setSavingAccess(false);
    }
  }

  async function toggleUserActive(u: SafeUser) {
    const res = await fetch("/api/settings/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: u.id, active: !u.active }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      showToast(data.error || "Unable to update account.", "error");
      return;
    }
    showToast(
      `${u.name} is now ${!u.active ? "Active" : "Deactivated"}.`,
      "success"
    );
    loadAll();
  }

  return (
    <div className="space-y-6">
      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveTab("users")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === "users"
              ? "bg-[#0F2942] text-white shadow-sm"
              : "border border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
          }`}
        >
          <Users className="h-4 w-4" />
          Admin &amp; Staff Accounts
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("logs")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === "logs"
              ? "bg-[#0F2942] text-white shadow-sm"
              : "border border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
          }`}
        >
          <Activity className="h-4 w-4" />
          System Activity Logs
        </button>
      </div>

      {/* Tab 1: Admin & Staff Accounts */}
      {activeTab === "users" && (
        <Card>
          <CardHeader className="flex-col gap-3 space-y-0 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Admin &amp; Staff Accounts</CardTitle>
              <CardDescription>
                Add, edit, or remove admin accounts, update passwords, and control dashboard page access
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {users.find((u) => u.id === currentUserId) && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const me = users.find((u) => u.id === currentUserId);
                    if (me) openEditAccountModal(me);
                  }}
                >
                  <Lock className="h-3.5 w-3.5" />
                  Change My Password
                </Button>
              )}
              <Button
                variant="primary"
                size="sm"
                onClick={() => setUserModalOpen(true)}
              >
                <Plus className="h-4 w-4" />
                Add Staff Account
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-300/80 bg-slate-50/80 text-[11px] font-semibold text-slate-500 uppercase">
                    <th className="px-5 py-3">User</th>
                    <th className="px-4 py-3">Email / Username</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Allowed Pages</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {loading ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-5 py-10 text-center text-slate-500"
                      >
                        Loading accounts...
                      </td>
                    </tr>
                  ) : (
                    paginatedUsers.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50/60">
                        <td className="px-5 py-3.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="font-semibold text-[#0F2942]">
                              {u.name}
                            </p>
                            {u.id === currentUserId && (
                              <Badge variant="gold">You</Badge>
                            )}
                            {isMainSuperAdminAccount(u) && (
                              <Badge variant="muted">Primary</Badge>
                            )}
                          </div>
                          <p className="text-[10px] text-slate-400">
                            {u.lastLoginAt
                              ? `Last login: ${formatDateTime(u.lastLoginAt)}`
                              : "Never logged in"}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-slate-600">
                          <p>{u.email}</p>
                          <p className="text-[11px] text-slate-400">
                            @{u.username}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge
                            variant={u.role === "super_admin" ? "gold" : "info"}
                          >
                            <ShieldCheck className="mr-1 h-3 w-3" />
                            {roleDisplayLabel(u.role)}
                          </Badge>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex max-w-xs flex-wrap gap-1">
                            {(u.allowedPages ?? []).map((pKey) => {
                              const nav = SIDEBAR_NAV_ITEMS.find(
                                (item) => item.key === pKey
                              );
                              return (
                                <Badge key={pKey} variant="default">
                                  {nav?.label ?? pKey}
                                </Badge>
                              );
                            })}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge dot variant={u.active ? "success" : "danger"}>
                            {u.active ? "Active" : "Inactive"}
                          </Badge>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openEditAccountModal(u)}
                              title="Edit name, username, email, or password"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Edit
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setEditingAccessUser(u);
                                setEditingPages(u.allowedPages ?? []);
                              }}
                            >
                              <KeyRound className="h-3.5 w-3.5" />
                              Pages
                            </Button>
                            {!isProtectedAccount(u) && (
                              <>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => toggleUserActive(u)}
                                >
                                  {u.active ? "Deactivate" : "Activate"}
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  title={`Remove ${u.name}`}
                                  className="h-8 w-8 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                                  onClick={() => setDeleteTargetUser(u)}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {!loading && (
              <PaginationBar
                currentPage={safeUsersPage}
                totalItems={users.length}
                itemLabel="users"
                onPageChange={setUsersPage}
              />
            )}
          </CardContent>
        </Card>
      )}

      {/* Tab 2: Activity Logs */}
      {activeTab === "logs" && (
        <Card>
          <CardHeader className="flex-col gap-3 space-y-0 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>System Activity Audit Trail</CardTitle>
              <CardDescription>
                Real-time log of logins, bookings, payments, customer updates,
                and configuration changes
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="self-start shrink-0 sm:self-auto"
              onClick={handleExportLogsPDF}
              disabled={filteredLogs.length === 0}
            >
              <FileText className="h-4 w-4 text-rose-600" />
              Export PDF ({filteredLogs.length})
            </Button>
          </CardHeader>
          <div className="flex flex-wrap items-center gap-2.5 border-b border-slate-300/80 bg-slate-50/70 px-5 py-3">
            <Select
              value={logUserFilter}
              onChange={(e) => setLogUserFilter(e.target.value)}
              className="h-9 min-w-[160px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 focus:border-[#0F2942] focus:outline-none"
            >
              <option value="">All Users</option>
              {logActors.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>

            <Select
              value={logModuleFilter}
              onChange={(e) => setLogModuleFilter(e.target.value)}
              className="h-9 min-w-[150px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 focus:border-[#0F2942] focus:outline-none"
            >
              <option value="">All Modules</option>
              {logModules.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </Select>

            <Select
              value={logDateRange}
              onChange={(e) =>
                setLogDateRange(
                  e.target.value as "all" | "today" | "this_month" | "custom"
                )
              }
              className="h-9 min-w-[150px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 focus:border-[#0F2942] focus:outline-none"
            >
              <option value="all">Period: All Time</option>
              <option value="today">Period: Today</option>
              <option value="this_month">Period: This Month</option>
              <option value="custom">Period: Custom Range</option>
            </Select>

            {logDateRange === "custom" && (
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={logCustomStart}
                  onChange={(e) => setLogCustomStart(e.target.value)}
                  className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs focus:border-[#0F2942] focus:outline-none"
                />
                <span className="text-xs text-slate-500">to</span>
                <input
                  type="date"
                  value={logCustomEnd}
                  onChange={(e) => setLogCustomEnd(e.target.value)}
                  className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs focus:border-[#0F2942] focus:outline-none"
                />
              </div>
            )}
          </div>
          <CardContent className="p-0">
            <div className="divide-y divide-slate-200">
              {filteredLogs.length === 0 ? (
                <p className="p-6 text-center text-xs text-slate-500">
                  No system activities match the selected filter.
                </p>
              ) : (
                filteredLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 text-xs"
                  >
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0F2942]/10 text-[#0F2942]">
                        <UserCheck className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900">
                          {log.details}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {log.actorName} ({roleDisplayLabel(log.actorRole)})
                          &bull; {log.module} &bull; {log.action}
                          {log.targetId ? ` • Ref: ${log.targetId}` : ""}
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] text-slate-500 tabular-nums">
                      {formatDateTime(log.timestamp)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Create Staff / Admin Account Modal with Page Checkboxes */}
      <Modal
        open={userModalOpen}
        onClose={() => setUserModalOpen(false)}
        title="Add Staff / Admin Account"
        description="Create a new account and select exactly which dashboard pages they can access"
        size="lg"
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Full Name
              </label>
              <input
                type="text"
                required
                value={newUser.name}
                onChange={(e) =>
                  setNewUser((p) => ({ ...p, name: e.target.value }))
                }
                placeholder="e.g. R. Aravinth"
                className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-[#0F2942] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Username
              </label>
              <input
                type="text"
                required
                value={newUser.username}
                onChange={(e) =>
                  setNewUser((p) => ({ ...p, username: e.target.value }))
                }
                placeholder="e.g. aravinth"
                className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-[#0F2942] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Email Address
              </label>
              <input
                type="email"
                required
                value={newUser.email}
                onChange={(e) =>
                  setNewUser((p) => ({ ...p, email: e.target.value }))
                }
                placeholder="staff@nkweddinghall.com"
                className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-[#0F2942] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Initial Password
              </label>
              <div className="relative">
                <input
                  type={showNewPassword ? "text" : "password"}
                  required
                  minLength={6}
                  value={newUser.password}
                  onChange={(e) =>
                    setNewUser((p) => ({ ...p, password: e.target.value }))
                  }
                  placeholder="Minimum 6 characters"
                  className="h-10 w-full rounded-lg border border-slate-300 pr-10 pl-3 text-sm focus:border-[#0F2942] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((prev) => !prev)}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label={showNewPassword ? "Hide password" : "Show password"}
                >
                  {showNewPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Account Role
            </label>
            <Select
              value={newUser.role}
              onChange={(e) => {
                const nextRole = e.target.value as UserRole;
                setNewUser((p) => ({
                  ...p,
                  role: nextRole,
                  allowedPages: getDefaultPagesForRole(nextRole),
                }));
              }}
              className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#0F2942] focus:outline-none"
            >
              <option value="admin_owner">Admin (Owner / Staff)</option>
              <option value="super_admin">Super Admin</option>
            </Select>
          </div>

          {/* Dashboard Page Access Checkboxes */}
          <div className="rounded-xl border border-slate-300 bg-slate-50/70 p-4">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-900">
                  Allowed Dashboard Pages
                </p>
                <p className="text-[11px] text-slate-500">
                  Only checked pages will appear in this user&apos;s sidebar and be accessible
                </p>
              </div>
              <span className="text-[11px] font-semibold text-[#0F2942]">
                {newUser.allowedPages.length} selected
              </span>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              {SIDEBAR_NAV_ITEMS.map((item) => {
                const requiredForSuperAdmin =
                  item.key === "settings" && newUser.role === "super_admin";
                const disabledForRole =
                  item.key === "settings" && newUser.role !== "super_admin";
                const isLocked = requiredForSuperAdmin || disabledForRole;
                const checked = requiredForSuperAdmin
                  ? true
                  : disabledForRole
                    ? false
                    : newUser.allowedPages.includes(item.key);
                return (
                  <label
                    key={item.key}
                    className={`flex items-start gap-2.5 rounded-lg border p-2.5 text-xs transition-colors ${
                      isLocked
                        ? checked
                          ? "border-[#0F2942] bg-white opacity-80 cursor-not-allowed"
                          : "border-slate-300 bg-slate-100/70 opacity-55 cursor-not-allowed"
                        : checked
                          ? "border-[#0F2942] bg-white cursor-pointer"
                          : "border-slate-300 bg-white/60 hover:bg-white cursor-pointer"
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled={isLocked}
                      checked={checked}
                      onChange={() => {
                        if (!isLocked) toggleNewUserPage(item.key);
                      }}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#0F2942]"
                    />
                    <div>
                      <p className="font-semibold text-slate-900">
                        {item.label}
                        {requiredForSuperAdmin && (
                          <span className="ml-1.5 text-[10px] font-medium text-slate-500">
                            (Required)
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {item.description}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-300/80 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setUserModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={savingUser}>
              {savingUser ? "Creating..." : "Create Staff Account"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Existing User's Page Access Modal */}
      <Modal
        open={Boolean(editingAccessUser)}
        onClose={() => setEditingAccessUser(null)}
        title={
          editingAccessUser
            ? `Page Permissions - ${editingAccessUser.name}`
            : "Page Permissions"
        }
        description="Check or uncheck the dashboard pages this staff member is allowed to view"
        size="lg"
      >
        <form onSubmit={handleSaveEditedAccess} className="space-y-4">
          <div className="grid gap-2 sm:grid-cols-2">
            {SIDEBAR_NAV_ITEMS.map((item) => {
              const requiredForSuperAdmin =
                item.key === "settings" &&
                editingAccessUser?.role === "super_admin";
              const disabledForRole =
                item.key === "settings" &&
                editingAccessUser?.role !== "super_admin";
              const isLocked = requiredForSuperAdmin || disabledForRole;
              const checked = requiredForSuperAdmin
                ? true
                : disabledForRole
                  ? false
                  : editingPages.includes(item.key);
              return (
                <label
                  key={item.key}
                  className={`flex items-start gap-2.5 rounded-lg border p-2.5 text-xs transition-colors ${
                    isLocked
                      ? checked
                        ? "border-[#0F2942] bg-slate-50 opacity-80 cursor-not-allowed"
                        : "border-slate-300 bg-slate-100/70 opacity-55 cursor-not-allowed"
                      : checked
                        ? "border-[#0F2942] bg-slate-50 cursor-pointer"
                        : "border-slate-300 bg-white hover:bg-slate-50 cursor-pointer"
                  }`}
                >
                  <input
                    type="checkbox"
                    disabled={isLocked}
                    checked={checked}
                    onChange={() => {
                      if (!isLocked) toggleEditingPage(item.key);
                    }}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#0F2942]"
                  />
                  <div>
                    <p className="font-semibold text-slate-900">
                      {item.label}
                      {requiredForSuperAdmin && (
                        <span className="ml-1.5 text-[10px] font-medium text-slate-500">
                          (Required)
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {item.description}
                    </p>
                  </div>
                </label>
              );
            })}
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-300/80 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditingAccessUser(null)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={savingAccess}>
              {savingAccess ? "Saving..." : "Save Permissions"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Account (Name, Username, Email, Role & Password) Modal */}
      <Modal
        open={Boolean(editingAccount)}
        onClose={() => setEditingAccount(null)}
        title={
          editingAccount
            ? editingAccount.id === currentUserId
              ? "Edit My Super Admin Account & Password"
              : `Edit Account — ${editingAccount.name}`
            : "Edit Account"
        }
        description="Update name, username, email, or set a new password. Leave password blank to keep current password."
        size="md"
      >
        <form onSubmit={handleSaveAccount} className="space-y-4">
          {editError && (
            <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {editError}
            </div>
          )}

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Full Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#0F2942] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Username <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={editUsername}
                onChange={(e) => setEditUsername(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#0F2942] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Email Address <span className="text-rose-500">*</span>
              </label>
              <input
                type="email"
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#0F2942] focus:outline-none"
              />
            </div>

            {editingAccount && !isProtectedAccount(editingAccount) && (
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Role
                </label>
                <Select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value as UserRole)}
                  className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#0F2942] focus:outline-none"
                >
                  <option value="admin_owner">Admin / Owner</option>
                  <option value="super_admin">Super Admin</option>
                </Select>
              </div>
            )}

            <div className="sm:col-span-2 border-t border-slate-300/80 pt-3">
              <p className="mb-2 text-xs font-semibold text-slate-700">
                Change Password (Optional)
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="relative">
                  <input
                    type={showEditPassword ? "text" : "password"}
                    value={editPassword}
                    onChange={(e) => setEditPassword(e.target.value)}
                    placeholder="New password (min 6 chars)"
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white pr-9 pl-3 text-sm focus:border-[#0F2942] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowEditPassword((s) => !s)}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label={
                      showEditPassword ? "Hide password" : "Show password"
                    }
                  >
                    {showEditPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>

                <div>
                  <input
                    type={showEditPassword ? "text" : "password"}
                    value={editConfirmPassword}
                    onChange={(e) => setEditConfirmPassword(e.target.value)}
                    placeholder="Confirm new password"
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#0F2942] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-300/80 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditingAccount(null)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={savingAccount}>
              {savingAccount ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Account Confirm */}
      <ConfirmDialog
        open={Boolean(deleteTargetUser)}
        onClose={() => setDeleteTargetUser(null)}
        onConfirm={handleDeleteUser}
        loading={deletingAccount}
        title="Remove Admin Account"
        message={`Permanently remove ${deleteTargetUser?.name} (@${deleteTargetUser?.username})? They will no longer be able to sign in.`}
        confirmLabel="Remove Account"
      />
    </div>
  );
}
