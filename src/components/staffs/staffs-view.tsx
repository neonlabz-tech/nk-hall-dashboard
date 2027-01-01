"use client";

import * as React from "react";
import {
  Briefcase,
  Calendar,
  Edit3,
  Eye,
  FileText,
  Phone,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserCog,
  UserX,
  Wallet,
} from "lucide-react";
import { formatCurrency, formatDate, getTodayISO } from "@/lib/format";
import {
  isValidPhone,
  sanitizeNumericInput,
  sanitizePhoneInput,
} from "@/lib/validation";
import type {
  ExpenseRecord,
  Staff,
  StaffSalaryType,
  StaffStatus,
} from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Modal } from "@/components/ui/modal";
import { PaginationBar, paginateItems } from "@/components/ui/pagination";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";

const SUGGESTED_STAFF_ROLES = [
  "Hall Manager",
  "Caretaker",
  "Cleaner",
  "Cook / Catering",
  "Security",
  "Sound & Lighting",
  "Decorator",
  "Event Helper",
];

type DateRangeFilter = "all" | "this_month" | "this_year" | "custom";

interface EnrichedStaff extends Staff {
  totalPaid: number;
  paidThisMonth: number;
  paymentCount: number;
  eventsWorked: number;
  lastPaymentDate: string | null;
}

function getRangeBounds(
  range: DateRangeFilter,
  customStart: string,
  customEnd: string
): { from: string; to: string; label: string } {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  if (range === "this_month") {
    const from = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-01`;
    const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return { from, to: fmt(last), label: "This Month" };
  }
  if (range === "this_year") {
    return {
      from: `${now.getFullYear()}-01-01`,
      to: `${now.getFullYear()}-12-31`,
      label: "This Year",
    };
  }
  if (range === "custom" && customStart && customEnd) {
    return {
      from: customStart,
      to: customEnd,
      label: `${customStart} to ${customEnd}`,
    };
  }
  return { from: "", to: "", label: "All Time" };
}

export function StaffsView({ userName }: { userName: string }) {
  const { showToast } = useToast();
  const [staffs, setStaffs] = React.useState<EnrichedStaff[]>([]);
  const [staffExpenses, setStaffExpenses] = React.useState<ExpenseRecord[]>([]);
  const [loading, setLoading] = React.useState(true);

  // Filters
  const [search, setSearch] = React.useState("");
  const [roleFilter, setRoleFilter] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("");
  const [salaryTypeFilter, setSalaryTypeFilter] = React.useState("");
  const [dateRange, setDateRange] = React.useState<DateRangeFilter>("all");
  const [customStart, setCustomStart] = React.useState("");
  const [customEnd, setCustomEnd] = React.useState("");
  const [page, setPage] = React.useState(1);

  // Add / Edit Modal
  const [formOpen, setFormOpen] = React.useState(false);
  const [editingStaff, setEditingStaff] = React.useState<Staff | null>(null);
  const [fullName, setFullName] = React.useState("");
  const [role, setRole] = React.useState("");
  const [phone1, setPhone1] = React.useState("");
  const [phone2, setPhone2] = React.useState("");
  const [nic, setNic] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [salaryType, setSalaryType] =
    React.useState<StaffSalaryType>("Monthly");
  const [defaultSalary, setDefaultSalary] = React.useState("");
  const [status, setStatus] = React.useState<StaffStatus>("Active");
  const [joinedDate, setJoinedDate] = React.useState(getTodayISO());
  const [notes, setNotes] = React.useState("");
  const [formError, setFormError] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  // Details / Payment History Modal
  const [viewingStaff, setViewingStaff] = React.useState<EnrichedStaff | null>(
    null
  );

  // Delete Confirm
  const [deleteTarget, setDeleteTarget] = React.useState<EnrichedStaff | null>(
    null
  );
  const [deleting, setDeleting] = React.useState(false);

  const loadStaffs = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/staffs");
      if (res.ok) {
        const data = (await res.json()) as {
          staffs: EnrichedStaff[];
          staffExpenses: ExpenseRecord[];
        };
        setStaffs(data.staffs);
        setStaffExpenses(data.staffExpenses);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadStaffs();
  }, [loadStaffs]);

  const bounds = React.useMemo(
    () => getRangeBounds(dateRange, customStart, customEnd),
    [dateRange, customStart, customEnd]
  );

  const rangedExpenses = React.useMemo(() => {
    if (!bounds.from || !bounds.to) return staffExpenses;
    return staffExpenses.filter(
      (e) => e.expenseDate >= bounds.from && e.expenseDate <= bounds.to
    );
  }, [staffExpenses, bounds]);

  // Unique roles for filter dropdown
  const allRoles = React.useMemo(() => {
    const set = new Set(SUGGESTED_STAFF_ROLES);
    for (const s of staffs) {
      if (s.role.trim()) set.add(s.role.trim());
    }
    return Array.from(set);
  }, [staffs]);

  // Enrich staff rows with period-filtered payment metrics
  const staffWithPeriodStats = React.useMemo(() => {
    return staffs.map((s) => {
      const periodPayments = rangedExpenses.filter((e) => e.staffId === s.id);
      const paidInPeriod = periodPayments.reduce((sum, e) => sum + e.amount, 0);
      const periodEvents = new Set(
        periodPayments.map((e) => e.bookingId).filter(Boolean)
      ).size;
      return {
        ...s,
        paidInPeriod,
        periodPaymentCount: periodPayments.length,
        periodEventsWorked: periodEvents,
        periodPayments,
      };
    });
  }, [staffs, rangedExpenses]);

  const filteredStaffs = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return staffWithPeriodStats.filter((s) => {
      if (roleFilter && s.role !== roleFilter) return false;
      if (statusFilter && s.status !== statusFilter) return false;
      if (salaryTypeFilter && s.salaryType !== salaryTypeFilter) return false;
      if (!q) return true;
      return (
        s.id.toLowerCase().includes(q) ||
        s.fullName.toLowerCase().includes(q) ||
        s.role.toLowerCase().includes(q) ||
        s.phone1.toLowerCase().includes(q) ||
        (s.phone2 || "").toLowerCase().includes(q) ||
        (s.nic || "").toLowerCase().includes(q)
      );
    });
  }, [staffWithPeriodStats, search, roleFilter, statusFilter, salaryTypeFilter]);

  React.useEffect(() => {
    setPage(1);
  }, [search, roleFilter, statusFilter, salaryTypeFilter, dateRange]);

  const { paginatedItems, safePage } = React.useMemo(
    () => paginateItems(filteredStaffs, page),
    [filteredStaffs, page]
  );

  // KPI Metrics
  const activeCount = staffs.filter((s) => s.status === "Active").length;
  const inactiveCount = staffs.length - activeCount;
  const totalPaidInPeriod = filteredStaffs.reduce(
    (sum, s) => sum + s.paidInPeriod,
    0
  );
  const totalPaymentsInPeriod = filteredStaffs.reduce(
    (sum, s) => sum + s.periodPaymentCount,
    0
  );
  const eventsCoveredInPeriod = React.useMemo(() => {
    const filteredIds = new Set(filteredStaffs.map((s) => s.id));
    const bookingIds = new Set(
      rangedExpenses
        .filter((e) => e.staffId && filteredIds.has(e.staffId) && e.bookingId)
        .map((e) => e.bookingId)
    );
    return bookingIds.size;
  }, [filteredStaffs, rangedExpenses]);

  const activeMonthlyPayroll = staffs
    .filter((s) => s.status === "Active" && s.salaryType === "Monthly")
    .reduce((sum, s) => sum + s.defaultSalary, 0);

  function openAddModal() {
    setEditingStaff(null);
    setFullName("");
    setRole("");
    setPhone1("");
    setPhone2("");
    setNic("");
    setAddress("");
    setSalaryType("Monthly");
    setDefaultSalary("");
    setStatus("Active");
    setJoinedDate(getTodayISO());
    setNotes("");
    setFormError("");
    setFormOpen(true);
  }

  function openEditModal(staff: Staff) {
    setEditingStaff(staff);
    setFullName(staff.fullName);
    setRole(staff.role);
    setPhone1(staff.phone1);
    setPhone2(staff.phone2 || "");
    setNic(staff.nic || "");
    setAddress(staff.address || "");
    setSalaryType(staff.salaryType);
    setDefaultSalary(String(staff.defaultSalary));
    setStatus(staff.status);
    setJoinedDate(staff.joinedDate || getTodayISO());
    setNotes(staff.notes || "");
    setFormError("");
    setFormOpen(true);
  }

  async function handleSaveStaff(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");

    if (!fullName.trim()) {
      setFormError("Please enter the staff member's full name.");
      return;
    }
    if (!role.trim()) {
      setFormError("Please select or enter a role / designation.");
      return;
    }
    if (!phone1.trim() || !isValidPhone(phone1)) {
      setFormError("Please enter a valid Sri Lankan primary phone number.");
      return;
    }
    if (phone2.trim() && !isValidPhone(phone2)) {
      setFormError("Secondary phone number must be a valid Sri Lankan number.");
      return;
    }
    const salaryNum = Number(defaultSalary || 0);
    if (!Number.isFinite(salaryNum) || salaryNum < 0) {
      setFormError("Default salary / rate must be 0 or greater.");
      return;
    }

    setSaving(true);
    try {
      const url = editingStaff
        ? `/api/staffs/${editingStaff.id}`
        : "/api/staffs";
      const method = editingStaff ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          role: role.trim(),
          phone1: phone1.trim(),
          phone2: phone2.trim(),
          nic: nic.trim(),
          address: address.trim(),
          salaryType,
          defaultSalary: salaryNum,
          status,
          joinedDate: joinedDate || getTodayISO(),
          notes: notes.trim(),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFormError(data.error || "Failed to save staff member.");
        return;
      }

      showToast(
        editingStaff
          ? `Staff ${fullName.trim()} updated.`
          : `Staff ${fullName.trim()} added.`,
        "success"
      );
      setFormOpen(false);
      await loadStaffs();
    } catch {
      setFormError("Network error while saving staff member.");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleStatus(staff: EnrichedStaff) {
    const nextStatus: StaffStatus =
      staff.status === "Active" ? "Inactive" : "Active";
    try {
      const res = await fetch(`/api/staffs/${staff.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) {
        showToast("Failed to update staff status.", "error");
        return;
      }
      showToast(`${staff.fullName} marked as ${nextStatus}.`, "success");
      await loadStaffs();
    } catch {
      showToast("Network error updating staff status.", "error");
    }
  }

  async function handleDeleteStaff() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/staffs/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast(data.error || "Could not delete staff member.", "error");
        return;
      }
      showToast(`Deleted staff ${deleteTarget.fullName}.`, "info");
      setDeleteTarget(null);
      await loadStaffs();
    } finally {
      setDeleting(false);
    }
  }

  async function handleExportPDF(singleStaff?: EnrichedStaff) {
    const { exportStaffReportToPDF } = await import("@/lib/export");
    const targetStaffs = singleStaff
      ? staffWithPeriodStats.filter((s) => s.id === singleStaff.id)
      : filteredStaffs;
    const targetIds = new Set(targetStaffs.map((s) => s.id));
    const targetPayments = rangedExpenses.filter(
      (e) => e.staffId && targetIds.has(e.staffId)
    );

    const eventsCovered = new Set(
      targetPayments.map((e) => e.bookingId).filter(Boolean)
    ).size;

    await exportStaffReportToPDF({
      title: singleStaff
        ? `${singleStaff.fullName} (${singleStaff.id}) - Work & Payment Report`
        : "Staff Directory & Payment Report",
      dateRangeLabel: bounds.label,
      generatedBy: userName,
      summary: {
        totalStaff: targetStaffs.length,
        activeStaff: targetStaffs.filter((s) => s.status === "Active").length,
        totalPaid: targetPayments.reduce((sum, e) => sum + e.amount, 0),
        totalPaymentsCount: targetPayments.length,
        eventsCovered,
      },
      staffRows: targetStaffs.map((s) => ({
        id: s.id,
        fullName: s.fullName,
        role: s.role,
        phone1: s.phone1,
        salaryType: s.salaryType,
        defaultSalary: s.defaultSalary,
        status: s.status,
        paidInPeriod: s.paidInPeriod,
        paymentCount: s.periodPaymentCount,
        eventsWorked: s.periodEventsWorked,
      })),
      paymentRows: targetPayments.map((p) => ({
        expenseId: p.id,
        expenseDate: p.expenseDate,
        staffName: p.staffName || p.paidTo || "-",
        title: p.title,
        bookingLabel: p.bookingLabel || "-",
        paymentMethod: p.paymentMethod,
        amount: p.amount,
        notes: p.notes || "-",
      })),
    });
    showToast("Staff PDF report downloaded.", "success");
  }

  const viewingStaffPayments = React.useMemo(() => {
    if (!viewingStaff) return [];
    return staffExpenses.filter((e) => e.staffId === viewingStaff.id);
  }, [viewingStaff, staffExpenses]);

  return (
    <div className="space-y-6">
      {/* KPI Summary Cards (1 per row on mobile, 4 on desktop) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-500">Active Staff</p>
              <UserCog className="h-4 w-4 text-slate-400" />
            </div>
            <p className="mt-1.5 text-xl font-bold text-[#0F2942] sm:text-2xl tabular-nums">
              {loading ? "..." : activeCount}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Total: {staffs.length} &bull; Inactive: {inactiveCount}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-500">
                Staff Paid ({bounds.label})
              </p>
              <Wallet className="h-4 w-4 text-rose-500" />
            </div>
            <p className="mt-1.5 text-xl font-bold text-rose-700 sm:text-2xl tabular-nums">
              {loading ? "..." : formatCurrency(totalPaidInPeriod)}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              {totalPaymentsInPeriod} recorded payment
              {totalPaymentsInPeriod === 1 ? "" : "s"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-500">
                Monthly Payroll Base
              </p>
              <Briefcase className="h-4 w-4 text-amber-600" />
            </div>
            <p className="mt-1.5 text-xl font-bold text-[#0F2942] sm:text-2xl tabular-nums">
              {loading ? "..." : formatCurrency(activeMonthlyPayroll)}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Active monthly salaried staff
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-500">
                Events Worked ({bounds.label})
              </p>
              <Calendar className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-1.5 text-xl font-bold text-emerald-700 sm:text-2xl tabular-nums">
              {loading ? "..." : eventsCoveredInPeriod}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Unique bookings tagged in staff payments
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filters & Actions */}
      <Card>
        <CardContent className="space-y-3 p-4 sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by staff ID, name, role, phone, or NIC..."
                className="h-10 w-full rounded-lg border border-slate-300 bg-slate-50 pr-3 pl-9 text-sm focus:border-[#0F2942] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => handleExportPDF()}
                disabled={loading || filteredStaffs.length === 0}
              >
                <FileText className="h-4 w-4 text-rose-600" />
                Export PDF
              </Button>
              <Button
                type="button"
                variant="primary"
                size="md"
                onClick={openAddModal}
              >
                <Plus className="h-4 w-4" />
                Add Staff
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <Select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs font-medium text-slate-700 focus:border-[#0F2942] focus:bg-white focus:outline-none"
            >
              <option value="">All Roles</option>
              {allRoles.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </Select>

            <Select
              value={salaryTypeFilter}
              onChange={(e) => setSalaryTypeFilter(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs font-medium text-slate-700 focus:border-[#0F2942] focus:bg-white focus:outline-none"
            >
              <option value="">All Pay Types</option>
              <option value="Monthly">Monthly</option>
              <option value="Per Event">Per Event</option>
              <option value="Daily">Daily</option>
            </Select>

            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs font-medium text-slate-700 focus:border-[#0F2942] focus:bg-white focus:outline-none"
            >
              <option value="">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </Select>

            <Select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as DateRangeFilter)}
              className="h-9 rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs font-medium text-slate-700 focus:border-[#0F2942] focus:bg-white focus:outline-none"
            >
              <option value="all">Report Period: All Time</option>
              <option value="this_month">Report Period: This Month</option>
              <option value="this_year">Report Period: This Year</option>
              <option value="custom">Report Period: Custom Range</option>
            </Select>
          </div>

          {dateRange === "custom" && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:max-w-md">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs focus:border-[#0F2942] focus:outline-none"
              />
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs focus:border-[#0F2942] focus:outline-none"
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Staff Directory Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-300/80 bg-slate-50/70 text-[11px] font-medium text-slate-500">
                  <th className="px-4 py-3">Staff ID &amp; Name</th>
                  <th className="px-4 py-3">Role &amp; Pay Type</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3 text-right">Default Rate</th>
                  <th className="px-4 py-3 text-right">
                    Paid ({bounds.label})
                  </th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {loading ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-5 py-12 text-center text-slate-500"
                    >
                      Loading staff directory...
                    </td>
                  </tr>
                ) : paginatedItems.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-5 py-12 text-center text-slate-500"
                    >
                      No staff members found. Click &ldquo;Add Staff&rdquo; to
                      register hall workers for salary auto-suggest &amp; PDF
                      reports.
                    </td>
                  </tr>
                ) : (
                  paginatedItems.map((s) => (
                    <tr
                      key={s.id}
                      className="transition-colors hover:bg-slate-50/80"
                    >
                      <td className="px-4 py-3 align-middle">
                        <p className="font-semibold text-slate-900">
                          {s.fullName}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                          {s.id}
                          {s.nic ? ` • NIC: ${s.nic}` : ""}
                        </p>
                      </td>
                      <td className="px-4 py-3 align-middle">
                        <p className="font-medium text-slate-800">{s.role}</p>
                        <Badge variant="muted" className="mt-1">
                          {s.salaryType}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 align-middle">
                        <p className="inline-flex items-center gap-1.5 text-slate-700 tabular-nums">
                          <Phone className="h-3 w-3 text-slate-400" />
                          {s.phone1}
                        </p>
                        {s.phone2 && (
                          <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                            {s.phone2}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right align-middle font-semibold text-slate-800 tabular-nums">
                        {formatCurrency(s.defaultSalary)}
                      </td>
                      <td className="px-4 py-3 text-right align-middle">
                        <p className="font-semibold text-rose-700 tabular-nums">
                          {formatCurrency(s.paidInPeriod)}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {s.periodPaymentCount} pay
                          {s.periodEventsWorked > 0
                            ? ` • ${s.periodEventsWorked} event${s.periodEventsWorked === 1 ? "" : "s"}`
                            : ""}
                        </p>
                      </td>
                      <td className="px-4 py-3 align-middle">
                        <Badge
                          variant={s.status === "Active" ? "success" : "muted"}
                          dot
                        >
                          {s.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right align-middle">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            title="View payment & work history"
                            onClick={() => setViewingStaff(s)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            title="Edit staff"
                            onClick={() => openEditModal(s)}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            title={
                              s.status === "Active"
                                ? "Mark Inactive"
                                : "Mark Active"
                            }
                            onClick={() => handleToggleStatus(s)}
                          >
                            {s.status === "Active" ? (
                              <UserX className="h-3.5 w-3.5 text-amber-600" />
                            ) : (
                              <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            title="Delete staff"
                            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                            onClick={() => setDeleteTarget(s)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <PaginationBar
            currentPage={safePage}
            totalItems={filteredStaffs.length}
            itemLabel="staff"
            onPageChange={setPage}
          />
        </CardContent>
      </Card>

      {/* Add / Edit Staff Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={
          editingStaff ? `Edit Staff (${editingStaff.id})` : "Add Staff Member"
        }
        description="Register hall workers for salary auto-suggest in Finance and PDF work/payment reports."
        size="lg"
      >
        <form onSubmit={handleSaveStaff} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {formError}
            </div>
          )}

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Full Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. K. Sivasubramaniam"
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#0F2942] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Role / Designation <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g. Cleaner, Cook, Security"
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#0F2942] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2 flex flex-wrap gap-1.5">
              {SUGGESTED_STAFF_ROLES.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRole(r)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                    role === r
                      ? "bg-[#0F2942] text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Primary Phone <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={phone1}
                onChange={(e) => setPhone1(sanitizePhoneInput(e.target.value))}
                placeholder="077 123 4567"
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#0F2942] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Secondary Phone (Optional)
              </label>
              <input
                type="text"
                value={phone2}
                onChange={(e) => setPhone2(sanitizePhoneInput(e.target.value))}
                placeholder="021 222 1234"
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#0F2942] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Pay Type <span className="text-rose-500">*</span>
              </label>
              <Select
                value={salaryType}
                onChange={(e) =>
                  setSalaryType(e.target.value as StaffSalaryType)
                }
                className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#0F2942] focus:outline-none"
              >
                <option value="Monthly">Monthly Salary</option>
                <option value="Per Event">Per Event Wage</option>
                <option value="Daily">Daily Wage</option>
              </Select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Default Salary / Rate (LKR)
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs font-semibold text-slate-500">
                  LKR
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={defaultSalary}
                  onChange={(e) =>
                    setDefaultSalary(sanitizeNumericInput(e.target.value))
                  }
                  placeholder="35000"
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white pr-3 pl-12 text-sm tabular-nums focus:border-[#0F2942] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                NIC Number (Optional)
              </label>
              <input
                type="text"
                value={nic}
                onChange={(e) => setNic(e.target.value)}
                placeholder="e.g. 199512345678"
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#0F2942] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Joined Date
              </label>
              <input
                type="date"
                value={joinedDate}
                onChange={(e) => setJoinedDate(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#0F2942] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Address (Optional)
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="e.g. Temple Road, Nallur, Jaffna"
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#0F2942] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Status
              </label>
              <Select
                value={status}
                onChange={(e) => setStatus(e.target.value as StaffStatus)}
                className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#0F2942] focus:outline-none"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </Select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Notes (Optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Bank details, shift notes..."
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#0F2942] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-300/80 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setFormOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving
                ? "Saving..."
                : editingStaff
                  ? "Update Staff"
                  : "Add Staff"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Staff Profile & Work/Payment History Modal */}
      <Modal
        open={Boolean(viewingStaff)}
        onClose={() => setViewingStaff(null)}
        title={
          viewingStaff
            ? `${viewingStaff.fullName} (${viewingStaff.id})`
            : "Staff Details"
        }
        description={
          viewingStaff
            ? `${viewingStaff.role} • ${viewingStaff.salaryType} (${formatCurrency(viewingStaff.defaultSalary)})`
            : undefined
        }
        size="xl"
        headerActions={
          viewingStaff ? (
            <Button
              type="button"
              variant="gold"
              size="sm"
              onClick={() => handleExportPDF(viewingStaff)}
            >
              <FileText className="h-3.5 w-3.5" />
              Export PDF
            </Button>
          ) : undefined
        }
      >
        {viewingStaff && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-300 bg-slate-50 p-3.5">
                <p className="text-[11px] font-medium text-slate-500">
                  Total Paid (All Time)
                </p>
                <p className="mt-1 text-lg font-bold text-rose-700 tabular-nums">
                  {formatCurrency(viewingStaff.totalPaid)}
                </p>
                <p className="text-[11px] text-slate-500">
                  {viewingStaff.paymentCount} payment
                  {viewingStaff.paymentCount === 1 ? "" : "s"}
                </p>
              </div>
              <div className="rounded-xl border border-slate-300 bg-slate-50 p-3.5">
                <p className="text-[11px] font-medium text-slate-500">
                  Paid This Month
                </p>
                <p className="mt-1 text-lg font-bold text-[#0F2942] tabular-nums">
                  {formatCurrency(viewingStaff.paidThisMonth)}
                </p>
                <p className="text-[11px] text-slate-500">
                  Rate: {formatCurrency(viewingStaff.defaultSalary)} (
                  {viewingStaff.salaryType})
                </p>
              </div>
              <div className="rounded-xl border border-slate-300 bg-slate-50 p-3.5">
                <p className="text-[11px] font-medium text-slate-500">
                  Events Worked
                </p>
                <p className="mt-1 text-lg font-bold text-emerald-700 tabular-nums">
                  {viewingStaff.eventsWorked}
                </p>
                <p className="text-[11px] text-slate-500">
                  Joined: {formatDate(viewingStaff.joinedDate)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 rounded-xl border border-slate-300 bg-white p-4 text-xs sm:grid-cols-2">
              <div>
                <span className="font-semibold text-slate-500">Phone:</span>{" "}
                <span className="text-slate-900">
                  {viewingStaff.phone1}
                  {viewingStaff.phone2 ? ` / ${viewingStaff.phone2}` : ""}
                </span>
              </div>
              <div>
                <span className="font-semibold text-slate-500">NIC:</span>{" "}
                <span className="text-slate-900">{viewingStaff.nic || "-"}</span>
              </div>
              <div className="sm:col-span-2">
                <span className="font-semibold text-slate-500">Address:</span>{" "}
                <span className="text-slate-900">
                  {viewingStaff.address || "-"}
                </span>
              </div>
              {viewingStaff.notes && (
                <div className="sm:col-span-2">
                  <span className="font-semibold text-slate-500">Notes:</span>{" "}
                  <span className="text-slate-900">{viewingStaff.notes}</span>
                </div>
              )}
            </div>

            <div>
              <h4 className="mb-2 text-xs font-semibold text-slate-700">
                Salary &amp; Event Work Payment History
              </h4>
              {viewingStaffPayments.length === 0 ? (
                <p className="rounded-xl border border-slate-300 bg-slate-50 py-8 text-center text-xs text-slate-500">
                  No salary or wage payments recorded yet. Record payments from
                  the Finance page by selecting this staff member.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-300">
                  <table className="w-full min-w-[540px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-300/80 bg-slate-50 text-[11px] font-medium text-slate-500">
                        <th className="px-3.5 py-2.5">Date &amp; ID</th>
                        <th className="px-3.5 py-2.5">Description</th>
                        <th className="px-3.5 py-2.5">Event / Booking</th>
                        <th className="px-3.5 py-2.5">Method</th>
                        <th className="px-3.5 py-2.5 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {viewingStaffPayments.map((p) => (
                        <tr key={p.id}>
                          <td className="px-3.5 py-2.5">
                            <p className="font-medium text-slate-900 tabular-nums">
                              {formatDate(p.expenseDate)}
                            </p>
                            <p className="text-[11px] text-slate-400">{p.id}</p>
                          </td>
                          <td className="px-3.5 py-2.5">
                            <p className="font-medium text-slate-900">
                              {p.title}
                            </p>
                            {p.notes && (
                              <p className="text-[11px] text-slate-500">
                                {p.notes}
                              </p>
                            )}
                          </td>
                          <td className="px-3.5 py-2.5 text-slate-600">
                            {p.bookingLabel ? (
                              <Badge variant="gold">{p.bookingLabel}</Badge>
                            ) : (
                              "-"
                            )}
                          </td>
                          <td className="px-3.5 py-2.5 text-slate-600">
                            {p.paymentMethod}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-semibold text-rose-700 tabular-nums">
                            {formatCurrency(p.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Staff Confirm */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteStaff}
        loading={deleting}
        title="Delete Staff Member"
        message={`Permanently delete ${deleteTarget?.fullName} (${deleteTarget?.id})? If they have payment history, mark them Inactive instead.`}
        confirmLabel="Delete Staff"
      />
    </div>
  );
}
