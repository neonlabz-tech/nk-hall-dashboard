"use client";

import * as React from "react";
import {
  Activity,
  Eye,
  EyeOff,
  FileCog,
  KeyRound,
  Plus,
  Save,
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
  EventCategoryConfig,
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

export function SettingsView() {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = React.useState<"users" | "forms" | "logs">(
    "users"
  );

  const [users, setUsers] = React.useState<SafeUser[]>([]);
  const [eventConfigs, setEventConfigs] = React.useState<EventCategoryConfig[]>(
    []
  );
  const [logs, setLogs] = React.useState<ActivityLog[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [usersPage, setUsersPage] = React.useState(1);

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

  // Event Config Editor
  const [selectedConfigId, setSelectedConfigId] = React.useState("");
  const [savingConfig, setSavingConfig] = React.useState(false);

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    try {
      const [uRes, cRes, lRes] = await Promise.all([
        fetch("/api/settings/users"),
        fetch("/api/settings/event-configs"),
        fetch("/api/settings/activity-logs"),
      ]);
      if (uRes.ok) {
        const uData = (await uRes.json()) as { users: SafeUser[] };
        setUsers(uData.users);
      } else {
        showToast("Failed to load staff accounts.", "error");
      }
      if (cRes.ok) {
        const cData = (await cRes.json()) as {
          eventConfigs: EventCategoryConfig[];
        };
        setEventConfigs(cData.eventConfigs);
        if (cData.eventConfigs[0]) {
          setSelectedConfigId((prev) => prev || cData.eventConfigs[0].id);
        }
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

  const activeConfig = eventConfigs.find((c) => c.id === selectedConfigId);

  function updateLocalConfig(updated: EventCategoryConfig) {
    setEventConfigs((prev) =>
      prev.map((c) => (c.id === updated.id ? updated : c))
    );
  }

  async function saveActiveConfig() {
    if (!activeConfig) return;
    setSavingConfig(true);
    try {
      const res = await fetch("/api/settings/event-configs", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config: activeConfig }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast(data.error || "Failed to save form configuration.", "error");
        return;
      }
      showToast(
        `Saved Tamil form configuration for ${activeConfig.eventType}.`,
        "success"
      );
      loadAll();
    } finally {
      setSavingConfig(false);
    }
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
              : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          }`}
        >
          <Users className="h-4 w-4" />
          Admin &amp; Staff Accounts
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("forms")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === "forms"
              ? "bg-[#0F2942] text-white shadow-sm"
              : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          }`}
        >
          <FileCog className="h-4 w-4" />
          Event Categories &amp; Tamil Form Config
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("logs")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === "logs"
              ? "bg-[#0F2942] text-white shadow-sm"
              : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          }`}
        >
          <Activity className="h-4 w-4" />
          System Activity Logs
        </button>
      </div>

      {/* Tab 1: Admin & Staff Accounts */}
      {activeTab === "users" && (
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Admin &amp; Staff Accounts</CardTitle>
              <CardDescription>
                Add staff accounts and control exactly which dashboard pages each account can view
              </CardDescription>
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setUserModalOpen(true)}
            >
              <Plus className="h-4 w-4" />
              Add Staff Account
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-semibold text-slate-500 uppercase">
                    <th className="px-5 py-3">User</th>
                    <th className="px-4 py-3">Email / Username</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Allowed Pages</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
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
                          <p className="font-semibold text-[#0F2942]">{u.name}</p>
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
                              onClick={() => {
                                setEditingAccessUser(u);
                                setEditingPages(u.allowedPages ?? []);
                              }}
                            >
                              <KeyRound className="h-3.5 w-3.5" />
                              Pages
                            </Button>
                            {u.username !== "owner" && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => toggleUserActive(u)}
                              >
                                {u.active ? "Deactivate" : "Activate"}
                              </Button>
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

      {/* Tab 2: Tamil Event Form Configuration */}
      {activeTab === "forms" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle>Event Categories</CardTitle>
              <CardDescription>
                Select a category to customize its Tamil booking form
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 p-4">
              {eventConfigs.map((cfg) => (
                <button
                  key={cfg.id}
                  type="button"
                  onClick={() => setSelectedConfigId(cfg.id)}
                  className={`w-full rounded-xl border px-3.5 py-3 text-left transition-colors cursor-pointer ${
                    selectedConfigId === cfg.id
                      ? "border-[#0F2942] bg-[#0F2942] text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <p className="text-xs font-semibold">{cfg.eventType}</p>
                  <p
                    className={`font-tamil mt-0.5 text-[11px] ${
                      selectedConfigId === cfg.id
                        ? "text-[#C8A24E]"
                        : "text-slate-500"
                    }`}
                  >
                    {cfg.tamilTitle}
                  </p>
                </button>
              ))}
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>
                  {activeConfig?.eventType ?? "Form Configuration"}
                </CardTitle>
                <CardDescription>
                  All booking form labels, placeholders, and instructions remain
                  in Unicode Tamil
                </CardDescription>
              </div>
              <Button
                variant="primary"
                size="sm"
                onClick={saveActiveConfig}
                disabled={savingConfig || !activeConfig}
              >
                <Save className="h-4 w-4" />
                {savingConfig ? "Saving..." : "Save Config"}
              </Button>
            </CardHeader>

            {activeConfig && (
              <CardContent className="font-tamil space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Tamil Form Title
                  </label>
                  <input
                    type="text"
                    value={activeConfig.tamilTitle}
                    onChange={(e) =>
                      updateLocalConfig({
                        ...activeConfig,
                        tamilTitle: e.target.value,
                      })
                    }
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Tamil Instructions
                  </label>
                  <textarea
                    rows={2}
                    value={activeConfig.tamilInstructions}
                    onChange={(e) =>
                      updateLocalConfig({
                        ...activeConfig,
                        tamilInstructions: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-[#0F2942]">
                      Event-Specific Tamil Fields ({activeConfig.fields.length})
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        updateLocalConfig({
                          ...activeConfig,
                          fields: [
                            ...activeConfig.fields,
                            {
                              key: `customField_${Date.now().toString().slice(-4)}`,
                              tamilLabel: "புதிய விவரம்",
                              tamilPlaceholder: "விவரத்தை உள்ளிடவும்",
                              type: "text",
                              required: false,
                            },
                          ],
                        })
                      }
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Field
                    </Button>
                  </div>

                  {activeConfig.fields.map((f, idx) => (
                    <div
                      key={f.key}
                      className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:flex-row sm:items-end"
                    >
                      <div className="grid flex-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                            Tamil Label ({f.key})
                          </label>
                          <input
                            type="text"
                            value={f.tamilLabel}
                            onChange={(e) => {
                              const next = [...activeConfig.fields];
                              next[idx] = { ...f, tamilLabel: e.target.value };
                              updateLocalConfig({
                                ...activeConfig,
                                fields: next,
                              });
                            }}
                            className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                            Tamil Placeholder
                          </label>
                          <input
                            type="text"
                            value={f.tamilPlaceholder}
                            onChange={(e) => {
                              const next = [...activeConfig.fields];
                              next[idx] = {
                                ...f,
                                tamilPlaceholder: e.target.value,
                              };
                              updateLocalConfig({
                                ...activeConfig,
                                fields: next,
                              });
                            }}
                            className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                          />
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        title={`Delete ${f.key}`}
                        className="h-9 w-9 shrink-0 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                        onClick={() => {
                          const next = activeConfig.fields.filter(
                            (_, i) => i !== idx
                          );
                          updateLocalConfig({ ...activeConfig, fields: next });
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              </CardContent>
            )}
          </Card>
        </div>
      )}

      {/* Tab 3: Activity Logs */}
      {activeTab === "logs" && (
        <Card>
          <CardHeader>
            <CardTitle>System Activity Audit Trail</CardTitle>
            <CardDescription>
              Real-time log of logins, bookings, payments, customer updates, and
              configuration changes
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-slate-100">
              {logs.length === 0 ? (
                <p className="p-6 text-center text-xs text-slate-500">
                  No system activities recorded yet.
                </p>
              ) : (
                logs.map((log) => (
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
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] text-slate-400">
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
                className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-[#0F2942] focus:outline-none"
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
                className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-[#0F2942] focus:outline-none"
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
                className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-[#0F2942] focus:outline-none"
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
                  className="h-10 w-full rounded-lg border border-slate-200 pr-10 pl-3 text-sm focus:border-[#0F2942] focus:outline-none"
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
              className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#0F2942] focus:outline-none"
            >
              <option value="admin_owner">Admin (Owner / Staff)</option>
              <option value="super_admin">Super Admin</option>
            </Select>
          </div>

          {/* Dashboard Page Access Checkboxes */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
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
                          : "border-slate-200 bg-slate-100/70 opacity-55 cursor-not-allowed"
                        : checked
                          ? "border-[#0F2942] bg-white cursor-pointer"
                          : "border-slate-200 bg-white/60 hover:bg-white cursor-pointer"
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

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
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
                        : "border-slate-200 bg-slate-100/70 opacity-55 cursor-not-allowed"
                      : checked
                        ? "border-[#0F2942] bg-slate-50 cursor-pointer"
                        : "border-slate-200 bg-white hover:bg-slate-50 cursor-pointer"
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

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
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
    </div>
  );
}
