"use client";

import * as React from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Clock3,
  Edit3,
  Plus,
  Receipt,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { formatCurrency, formatDate, getTodayISO } from "@/lib/format";
import { sanitizeNumericInput } from "@/lib/validation";
import type {
  Booking,
  ExpenseRecord,
  PaymentMethod,
  Staff,
  UserRole,
} from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Modal } from "@/components/ui/modal";
import { PaginationBar, paginateItems } from "@/components/ui/pagination";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import {
  PaymentsView,
  type EnrichedPayment,
} from "@/components/payments/payments-view";

export const SUGGESTED_EXPENSE_CATEGORIES = [
  "Staff Salary",
  "Utilities (Electricity / Water)",
  "Catering & Kitchen Supplies",
  "Hall Maintenance & Repairs",
  "Decoration & Equipment",
  "Cleaning & Security",
  "Other Expense",
];

type FinanceTab = "payments" | "expenses" | "ledger";
type DateRangeFilter = "all" | "this_month" | "this_year" | "custom";

function getRangeBounds(
  range: DateRangeFilter,
  customStart: string,
  customEnd: string
): { from: string; to: string } {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  if (range === "this_month") {
    const from = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-01`;
    const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return { from, to: fmt(last) };
  }
  if (range === "this_year") {
    return {
      from: `${now.getFullYear()}-01-01`,
      to: `${now.getFullYear()}-12-31`,
    };
  }
  if (range === "custom" && customStart && customEnd) {
    return { from: customStart, to: customEnd };
  }
  return { from: "", to: "" };
}

export function FinanceView({
  userRole,
  initialPayments = [],
  initialBookings = [],
  initialExpenses = [],
  initialStaffs = [],
}: {
  userRole: UserRole;
  initialPayments?: EnrichedPayment[];
  initialBookings?: Booking[];
  initialExpenses?: ExpenseRecord[];
  initialStaffs?: Staff[];
}) {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = React.useState<FinanceTab>("payments");

  // Shared live state for KPI cards & Ledger
  const [payments, setPayments] =
    React.useState<EnrichedPayment[]>(initialPayments);
  const [bookings, setBookings] = React.useState<Booking[]>(initialBookings);
  const [expenses, setExpenses] =
    React.useState<ExpenseRecord[]>(initialExpenses);
  const [staffs, setStaffs] = React.useState<Staff[]>(initialStaffs);

  // Shared Date Range Filter for KPIs & Ledger
  const [dateRange, setDateRange] = React.useState<DateRangeFilter>("all");
  const [customStart, setCustomStart] = React.useState("");
  const [customEnd, setCustomEnd] = React.useState("");

  // Expense Tab Filters
  const [expenseSearch, setExpenseSearch] = React.useState("");
  const [expenseCategoryFilter, setExpenseCategoryFilter] = React.useState("");
  const [expenseMethodFilter, setExpenseMethodFilter] = React.useState("");
  const [expensePage, setExpensePage] = React.useState(1);

  // Ledger Tab Filters
  const [ledgerTypeFilter, setLedgerTypeFilter] = React.useState<
    "all" | "income" | "expense"
  >("all");
  const [ledgerSearch, setLedgerSearch] = React.useState("");
  const [ledgerPage, setLedgerPage] = React.useState(1);

  // Add / Edit Expense Modal
  const [expenseModalOpen, setExpenseModalOpen] = React.useState(false);
  const [editingExpense, setEditingExpense] =
    React.useState<ExpenseRecord | null>(null);
  const [expTitle, setExpTitle] = React.useState("");
  const [expCategory, setExpCategory] = React.useState("");
  const [categoryMenuOpen, setCategoryMenuOpen] = React.useState(false);
  const categoryBoxRef = React.useRef<HTMLDivElement>(null);
  const [expAmount, setExpAmount] = React.useState("");
  const [expMethod, setExpMethod] = React.useState<PaymentMethod>("Cash");
  const [expDate, setExpDate] = React.useState(getTodayISO());
  const [expPaidTo, setExpPaidTo] = React.useState("");
  const [expStaffId, setExpStaffId] = React.useState("");
  const [staffMenuOpen, setStaffMenuOpen] = React.useState(false);
  const staffBoxRef = React.useRef<HTMLDivElement>(null);
  const [expBookingId, setExpBookingId] = React.useState("");
  const [expRefNo, setExpRefNo] = React.useState("");
  const [expNotes, setExpNotes] = React.useState("");
  const [expError, setExpError] = React.useState("");
  const [savingExpense, setSavingExpense] = React.useState(false);

  // Delete Expense Confirm
  const [deleteTarget, setDeleteTarget] = React.useState<ExpenseRecord | null>(
    null
  );
  const [deletingExpense, setDeletingExpense] = React.useState(false);

  React.useEffect(() => {
    if (!categoryMenuOpen && !staffMenuOpen) return;
    function handleOutside(e: MouseEvent) {
      if (
        categoryBoxRef.current &&
        !categoryBoxRef.current.contains(e.target as Node)
      ) {
        setCategoryMenuOpen(false);
      }
      if (
        staffBoxRef.current &&
        !staffBoxRef.current.contains(e.target as Node)
      ) {
        setStaffMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [categoryMenuOpen, staffMenuOpen]);

  const refreshAllFinance = React.useCallback(async () => {
    try {
      const [payRes, expRes, staffRes] = await Promise.all([
        fetch("/api/payments"),
        fetch("/api/expenses"),
        fetch("/api/staffs"),
      ]);
      if (payRes.ok) {
        const payData = (await payRes.json()) as {
          payments: EnrichedPayment[];
          bookings: Booking[];
        };
        setPayments(payData.payments);
        setBookings(payData.bookings);
      }
      if (expRes.ok) {
        const expData = (await expRes.json()) as { expenses: ExpenseRecord[] };
        setExpenses(expData.expenses);
      }
      if (staffRes.ok) {
        const staffData = (await staffRes.json()) as { staffs: Staff[] };
        setStaffs(staffData.staffs);
      }
    } catch {
      // Keep existing state on network error
    }
  }, []);

  const bounds = React.useMemo(
    () => getRangeBounds(dateRange, customStart, customEnd),
    [dateRange, customStart, customEnd]
  );

  const inRange = React.useCallback(
    (isoDate: string) => {
      if (!bounds.from || !bounds.to) return true;
      return isoDate >= bounds.from && isoDate <= bounds.to;
    },
    [bounds]
  );

  const rangedPayments = React.useMemo(
    () => payments.filter((p) => inRange(p.paymentDate)),
    [payments, inRange]
  );

  const rangedExpenses = React.useMemo(
    () => expenses.filter((e) => inRange(e.expenseDate)),
    [expenses, inRange]
  );

  // 4 Finance KPIs
  const totalIncome = React.useMemo(
    () => rangedPayments.reduce((sum, p) => sum + p.paymentAmount, 0),
    [rangedPayments]
  );

  const holdBalancePayment = React.useMemo(
    () =>
      bookings
        .filter((b) => b.bookingStatus !== "Cancelled")
        .reduce((sum, b) => sum + b.remainingBalance, 0),
    [bookings]
  );

  const totalExpenses = React.useMemo(
    () => rangedExpenses.reduce((sum, e) => sum + e.amount, 0),
    [rangedExpenses]
  );

  const netProfit = totalIncome - totalExpenses;

  // All unique categories (suggested + any custom categories already saved)
  const allCategories = React.useMemo(() => {
    const set = new Set(SUGGESTED_EXPENSE_CATEGORIES);
    for (const e of expenses) {
      if (e.category.trim()) set.add(e.category.trim());
    }
    return Array.from(set);
  }, [expenses]);

  const filteredCategorySuggestions = React.useMemo(() => {
    const q = expCategory.trim().toLowerCase();
    if (!q) return allCategories;
    return allCategories.filter((c) => c.toLowerCase().includes(q));
  }, [allCategories, expCategory]);

  const filteredStaffSuggestions = React.useMemo(() => {
    const activeFirst = [...staffs].sort((a, b) => {
      if (a.status !== b.status) return a.status === "Active" ? -1 : 1;
      return a.fullName.localeCompare(b.fullName);
    });
    const q = expPaidTo.trim().toLowerCase();
    if (!q) return activeFirst;
    return activeFirst.filter(
      (s) =>
        s.fullName.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        s.role.toLowerCase().includes(q) ||
        s.phone1.toLowerCase().includes(q)
    );
  }, [staffs, expPaidTo]);

  const selectedStaffObj = React.useMemo(
    () => staffs.find((s) => s.id === expStaffId) || null,
    [staffs, expStaffId]
  );

  const isStaffSalaryCategory =
    expCategory.trim().toLowerCase() === "staff salary";

  function handleCategoryChange(nextCategory: string) {
    setExpCategory(nextCategory);
    if (nextCategory.trim().toLowerCase() !== "staff salary") {
      setExpStaffId("");
      setExpBookingId("");
      setStaffMenuOpen(false);
    }
  }

  // Filtered Expenses Table
  const filteredExpenses = React.useMemo(() => {
    const q = expenseSearch.trim().toLowerCase();
    return rangedExpenses.filter((e) => {
      if (expenseCategoryFilter && e.category !== expenseCategoryFilter)
        return false;
      if (expenseMethodFilter && e.paymentMethod !== expenseMethodFilter)
        return false;
      if (!q) return true;
      return (
        e.id.toLowerCase().includes(q) ||
        e.title.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        (e.paidTo || "").toLowerCase().includes(q) ||
        (e.referenceNo || "").toLowerCase().includes(q)
      );
    });
  }, [
    rangedExpenses,
    expenseSearch,
    expenseCategoryFilter,
    expenseMethodFilter,
  ]);

  React.useEffect(() => {
    setExpensePage(1);
  }, [expenseSearch, expenseCategoryFilter, expenseMethodFilter, dateRange]);

  const { paginatedItems: paginatedExpenses, safePage: safeExpensePage } =
    React.useMemo(
      () => paginateItems(filteredExpenses, expensePage),
      [filteredExpenses, expensePage]
    );

  // Combined Cash Flow Ledger (Income + Expenses)
  const ledgerRows = React.useMemo(() => {
    const incomeEntries = rangedPayments.map((p) => ({
      id: p.id,
      date: p.paymentDate,
      createdAt: p.createdAt,
      type: "income" as const,
      category: `Hall Booking (${p.bookingId})`,
      title: p.customerName,
      method: p.paymentMethod,
      amount: p.paymentAmount,
      notes: p.notes || p.paymentType,
      recordedBy: p.recordedBy,
    }));

    const expenseEntries = rangedExpenses.map((e) => ({
      id: e.id,
      date: e.expenseDate,
      createdAt: e.createdAt,
      type: "expense" as const,
      category: e.category,
      title: e.paidTo ? `${e.title} (${e.paidTo})` : e.title,
      method: e.paymentMethod,
      amount: e.amount,
      notes: e.notes || e.referenceNo || "-",
      recordedBy: e.recordedBy,
    }));

    const combined = [...incomeEntries, ...expenseEntries].sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return b.createdAt.localeCompare(a.createdAt);
    });

    const q = ledgerSearch.trim().toLowerCase();
    return combined.filter((row) => {
      if (ledgerTypeFilter !== "all" && row.type !== ledgerTypeFilter)
        return false;
      if (!q) return true;
      return (
        row.id.toLowerCase().includes(q) ||
        row.title.toLowerCase().includes(q) ||
        row.category.toLowerCase().includes(q) ||
        row.method.toLowerCase().includes(q) ||
        row.notes.toLowerCase().includes(q)
      );
    });
  }, [rangedPayments, rangedExpenses, ledgerTypeFilter, ledgerSearch]);

  React.useEffect(() => {
    setLedgerPage(1);
  }, [ledgerTypeFilter, ledgerSearch, dateRange]);

  const { paginatedItems: paginatedLedger, safePage: safeLedgerPage } =
    React.useMemo(
      () => paginateItems(ledgerRows, ledgerPage),
      [ledgerRows, ledgerPage]
    );

  function openAddExpenseModal() {
    setEditingExpense(null);
    setExpTitle("");
    setExpCategory("");
    setExpAmount("");
    setExpMethod("Cash");
    setExpDate(getTodayISO());
    setExpPaidTo("");
    setExpStaffId("");
    setExpBookingId("");
    setExpRefNo("");
    setExpNotes("");
    setExpError("");
    setCategoryMenuOpen(false);
    setStaffMenuOpen(false);
    setExpenseModalOpen(true);
  }

  function openEditExpenseModal(exp: ExpenseRecord) {
    setEditingExpense(exp);
    setExpTitle(exp.title);
    setExpCategory(exp.category);
    setExpAmount(String(exp.amount));
    setExpMethod(exp.paymentMethod);
    setExpDate(exp.expenseDate);
    setExpPaidTo(exp.paidTo || exp.staffName || "");
    setExpStaffId(exp.staffId || "");
    setExpBookingId(exp.bookingId || "");
    setExpRefNo(exp.referenceNo || "");
    setExpNotes(exp.notes || "");
    setExpError("");
    setCategoryMenuOpen(false);
    setStaffMenuOpen(false);
    setExpenseModalOpen(true);
  }

  function handleSelectStaffSuggestion(staff: Staff) {
    setExpStaffId(staff.id);
    setExpPaidTo(staff.fullName);
    if (!expAmount && staff.defaultSalary > 0) {
      setExpAmount(String(staff.defaultSalary));
    }
    if (!expTitle.trim()) {
      setExpTitle(`${staff.fullName} - ${staff.role} (${staff.salaryType})`);
    }
    if (!expCategory.trim()) {
      setExpCategory("Staff Salary");
    }
    setStaffMenuOpen(false);
  }

  async function handleSaveExpense(e: React.FormEvent) {
    e.preventDefault();
    setExpError("");

    const numericAmount = Number(expAmount);
    if (!expTitle.trim()) {
      setExpError("Please enter an expense title or description.");
      return;
    }
    if (!expCategory.trim()) {
      setExpError("Please select or type an expense category.");
      return;
    }
    if (!numericAmount || numericAmount <= 0) {
      setExpError("Please enter a valid expense amount in LKR.");
      return;
    }

    setSavingExpense(true);
    try {
      const url = editingExpense
        ? `/api/expenses/${editingExpense.id}`
        : "/api/expenses";
      const method = editingExpense ? "PATCH" : "POST";

      const selectedBooking = isStaffSalaryCategory
        ? bookings.find((b) => b.id === expBookingId)
        : undefined;
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: expTitle.trim(),
          category: expCategory.trim(),
          amount: numericAmount,
          paymentMethod: expMethod,
          expenseDate: expDate || getTodayISO(),
          paidTo: expPaidTo.trim(),
          staffId: isStaffSalaryCategory ? expStaffId || "" : "",
          staffName: isStaffSalaryCategory
            ? selectedStaffObj?.fullName || ""
            : "",
          bookingId: isStaffSalaryCategory ? expBookingId || "" : "",
          bookingLabel: selectedBooking
            ? `${selectedBooking.id} • ${selectedBooking.eventName} (${selectedBooking.eventDate})`
            : "",
          referenceNo: expRefNo.trim(),
          notes: expNotes.trim(),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setExpError(data.error || "Failed to save expense.");
        return;
      }

      showToast(
        editingExpense
          ? `Expense ${editingExpense.id} updated.`
          : "Expense recorded successfully.",
        "success"
      );
      setExpenseModalOpen(false);
      await refreshAllFinance();
    } finally {
      setSavingExpense(false);
    }
  }

  async function handleDeleteExpense() {
    if (!deleteTarget) return;
    setDeletingExpense(true);
    try {
      const res = await fetch(`/api/expenses/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast(data.error || "Failed to delete expense.", "error");
        return;
      }
      showToast(`Expense ${deleteTarget.id} deleted.`, "success");
      setDeleteTarget(null);
      await refreshAllFinance();
    } finally {
      setDeletingExpense(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Shared Date Filter Bar */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "all", label: "All Time" },
              { id: "this_month", label: "This Month" },
              { id: "this_year", label: "This Year" },
              { id: "custom", label: "Custom" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setDateRange(opt.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                dateRange === opt.id
                  ? "bg-[#0F2942] text-white shadow-sm"
                  : "bg-white text-slate-600 border border-slate-300 hover:bg-slate-50"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {dateRange === "custom" && (
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:flex">
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="h-9 min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-700 focus:border-[#0F2942] focus:outline-none"
            />
            <span className="text-xs text-slate-400">to</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="h-9 min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-700 focus:border-[#0F2942] focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* 4 Finance KPI Boxes */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-500">
                Total Income (Bookings)
              </p>
              <Wallet className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {formatCurrency(totalIncome)}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              {rangedPayments.length} payment
              {rangedPayments.length === 1 ? "" : "s"} collected
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-500">
                Hold / Balance Payment
              </p>
              <Clock3 className="h-4 w-4 text-amber-600" />
            </div>
            <p className="mt-2 text-2xl font-semibold tracking-tight text-amber-700 tabular-nums">
              {formatCurrency(holdBalancePayment)}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              Outstanding across active bookings
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-500">
                Total Expenses
              </p>
              <Receipt className="h-4 w-4 text-rose-600" />
            </div>
            <p className="mt-2 text-2xl font-semibold tracking-tight text-rose-700 tabular-nums">
              {formatCurrency(totalExpenses)}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              {rangedExpenses.length} expense
              {rangedExpenses.length === 1 ? "" : "s"} &amp; salaries
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-500">Net Profit</p>
              {netProfit >= 0 ? (
                <TrendingUp className="h-4 w-4 text-emerald-600" />
              ) : (
                <TrendingDown className="h-4 w-4 text-rose-600" />
              )}
            </div>
            <p
              className={`mt-2 text-2xl font-semibold tracking-tight tabular-nums ${
                netProfit >= 0 ? "text-emerald-700" : "text-rose-700"
              }`}
            >
              {formatCurrency(netProfit)}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              Total Income minus Total Expenses
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 3-Tab Navigation */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-300 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("payments")}
          className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === "payments"
              ? "bg-[#0F2942] text-white shadow-sm"
              : "bg-white text-slate-600 border border-slate-300 hover:bg-slate-50"
          }`}
        >
          Booking Payments ({payments.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("expenses")}
          className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === "expenses"
              ? "bg-[#0F2942] text-white shadow-sm"
              : "bg-white text-slate-600 border border-slate-300 hover:bg-slate-50"
          }`}
        >
          Expenses &amp; Salaries ({rangedExpenses.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("ledger")}
          className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === "ledger"
              ? "bg-[#0F2942] text-white shadow-sm"
              : "bg-white text-slate-600 border border-slate-300 hover:bg-slate-50"
          }`}
        >
          Cash Flow Ledger ({ledgerRows.length})
        </button>
      </div>

      {/* TAB 1: Booking Payments (Income) */}
      {activeTab === "payments" && (
        <PaymentsView
          userRole={userRole}
          initialPayments={payments}
          initialBookings={bookings}
          onPaymentsChanged={refreshAllFinance}
        />
      )}

      {/* TAB 2: Expenses & Salaries */}
      {activeTab === "expenses" && (
        <div className="space-y-5">
          <Card>
            <CardContent className="p-4 sm:p-5">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                <div className="grid flex-1 gap-3 sm:grid-cols-3">
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={expenseSearch}
                      onChange={(e) => setExpenseSearch(e.target.value)}
                      placeholder="Search title, vendor, staff, ref..."
                      className="h-9 w-full rounded-lg border border-slate-300 bg-slate-50 pr-3 pl-8 text-xs focus:border-[#0F2942] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <Select
                    value={expenseCategoryFilter}
                    onChange={(e) => setExpenseCategoryFilter(e.target.value)}
                    className="h-9 rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs focus:border-[#0F2942] focus:bg-white focus:outline-none"
                  >
                    <option value="">All Categories</option>
                    {allCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </Select>

                  <Select
                    value={expenseMethodFilter}
                    onChange={(e) => setExpenseMethodFilter(e.target.value)}
                    className="h-9 rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs focus:border-[#0F2942] focus:bg-white focus:outline-none"
                  >
                    <option value="">All Methods</option>
                    <option value="Cash">Cash</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Card">Card</option>
                  </Select>
                </div>

                <Button
                  variant="primary"
                  onClick={openAddExpenseModal}
                  className="h-9 w-full shrink-0 lg:w-auto"
                >
                  <Plus className="h-4 w-4" />
                  Add Expense / Salary
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-300/80 bg-slate-50/70 text-[11px] font-medium text-slate-500">
                      <th className="px-4 py-3">ID &amp; Date</th>
                      <th className="px-4 py-3">Description &amp; Paid To</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Method</th>
                      <th className="px-4 py-3 text-right">Amount</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {paginatedExpenses.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-5 py-12 text-center text-slate-500"
                        >
                          No expenses recorded yet. Click &ldquo;Add Expense /
                          Salary&rdquo; to record salaries or hall expenses.
                        </td>
                      </tr>
                    ) : (
                      paginatedExpenses.map((exp) => (
                        <tr
                          key={exp.id}
                          className="transition-colors hover:bg-slate-50/70"
                        >
                          <td className="px-4 py-3 align-middle">
                            <p className="font-semibold text-slate-900 tabular-nums">
                              {exp.id}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                              {formatDate(exp.expenseDate)}
                            </p>
                          </td>
                          <td className="px-4 py-3 align-middle">
                            <p className="font-medium text-slate-900">
                              {exp.title}
                            </p>
                            {(exp.paidTo || exp.referenceNo || exp.bookingLabel) && (
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                                {exp.paidTo && (
                                  <span>
                                    To: {exp.paidTo}
                                    {exp.staffId ? ` (${exp.staffId})` : ""}
                                  </span>
                                )}
                                {exp.bookingLabel && (
                                  <Badge variant="gold">
                                    Event: {exp.bookingLabel}
                                  </Badge>
                                )}
                                {exp.referenceNo && (
                                  <span>Ref: {exp.referenceNo}</span>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 align-middle">
                            <Badge variant="muted">{exp.category}</Badge>
                          </td>
                          <td className="px-4 py-3 align-middle text-slate-600">
                            {exp.paymentMethod}
                          </td>
                          <td className="px-4 py-3 text-right align-middle font-semibold text-rose-700 tabular-nums">
                            - {formatCurrency(exp.amount)}
                          </td>
                          <td className="px-4 py-3 text-right align-middle">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                title="Edit expense"
                                onClick={() => openEditExpenseModal(exp)}
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </Button>
                              {userRole === "super_admin" && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  title="Delete expense"
                                  className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                                  onClick={() => setDeleteTarget(exp)}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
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

              <PaginationBar
                currentPage={safeExpensePage}
                totalItems={filteredExpenses.length}
                onPageChange={setExpensePage}
              />
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 3: Combined Cash Flow Ledger */}
      {activeTab === "ledger" && (
        <div className="space-y-5">
          <Card>
            <CardContent className="p-4 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={ledgerSearch}
                    onChange={(e) => setLedgerSearch(e.target.value)}
                    placeholder="Search ledger by ID, customer, expense, category..."
                    className="h-9 w-full rounded-lg border border-slate-300 bg-slate-50 pr-3 pl-8 text-xs focus:border-[#0F2942] focus:bg-white focus:outline-none"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  {(
                    [
                      { id: "all", label: "All Entries" },
                      { id: "income", label: "Income (+)" },
                      { id: "expense", label: "Expenses (-)" },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setLedgerTypeFilter(t.id)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        ledgerTypeFilter === t.id
                          ? "bg-[#0F2942] text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-300/80 bg-slate-50/70 text-[11px] font-medium text-slate-500">
                      <th className="px-4 py-3">Date &amp; Ref</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Details</th>
                      <th className="px-4 py-3">Method</th>
                      <th className="px-4 py-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {paginatedLedger.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-5 py-12 text-center text-slate-500"
                        >
                          No cash flow entries found for the selected filter.
                        </td>
                      </tr>
                    ) : (
                      paginatedLedger.map((row) => (
                        <tr
                          key={`${row.type}-${row.id}`}
                          className="transition-colors hover:bg-slate-50/70"
                        >
                          <td className="px-4 py-3 align-middle">
                            <p className="font-semibold text-slate-900 tabular-nums">
                              {formatDate(row.date)}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                              {row.id}
                            </p>
                          </td>
                          <td className="px-4 py-3 align-middle">
                            {row.type === "income" ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                                <ArrowDownLeft className="h-3 w-3" />
                                Income
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
                                <ArrowUpRight className="h-3 w-3" />
                                Expense
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 align-middle text-slate-700">
                            {row.category}
                          </td>
                          <td className="px-4 py-3 align-middle">
                            <p className="font-medium text-slate-900">
                              {row.title}
                            </p>
                            <p className="mt-0.5 truncate max-w-[240px] text-[11px] text-slate-400">
                              {row.notes}
                            </p>
                          </td>
                          <td className="px-4 py-3 align-middle text-slate-600">
                            {row.method}
                          </td>
                          <td
                            className={`px-4 py-3 text-right align-middle font-semibold tabular-nums ${
                              row.type === "income"
                                ? "text-emerald-700"
                                : "text-rose-700"
                            }`}
                          >
                            {row.type === "income" ? "+ " : "- "}
                            {formatCurrency(row.amount)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <PaginationBar
                currentPage={safeLedgerPage}
                totalItems={ledgerRows.length}
                onPageChange={setLedgerPage}
              />
            </CardContent>
          </Card>
        </div>
      )}

      {/* Add / Edit Expense Modal */}
      <Modal
        open={expenseModalOpen}
        onClose={() => setExpenseModalOpen(false)}
        title={
          editingExpense
            ? `Edit Expense (${editingExpense.id})`
            : "Add Expense / Salary"
        }
        description="Record staff salaries, utility bills, catering supplies, or any custom hall expense."
        size="lg"
      >
        <form onSubmit={handleSaveExpense} className="space-y-4">
          {expError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {expError}
            </div>
          )}

          <div className="grid gap-3.5 sm:grid-cols-2">
            {/* Smart Category Combobox: default empty, clickable suggestions OR custom typing */}
            <div ref={categoryBoxRef} className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Category (Select or Type Custom)
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={expCategory}
                  onFocus={() => setCategoryMenuOpen(true)}
                  onChange={(e) => {
                    handleCategoryChange(e.target.value);
                    setCategoryMenuOpen(true);
                  }}
                  placeholder="Type any category or click a suggestion below..."
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#0F2942] focus:outline-none"
                />
                {categoryMenuOpen && filteredCategorySuggestions.length > 0 && (
                  <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-48 overflow-y-auto rounded-xl border border-slate-300 bg-white p-1.5 shadow-lg">
                    {filteredCategorySuggestions.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          handleCategoryChange(cat);
                          setCategoryMenuOpen(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                          expCategory === cat
                            ? "bg-[#0F2942] text-white"
                            : "text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        <span>{cat}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {SUGGESTED_EXPENSE_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      handleCategoryChange(cat);
                      setCategoryMenuOpen(false);
                    }}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                      expCategory === cat
                        ? "bg-[#0F2942] text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {isStaffSalaryCategory && (
              <div ref={staffBoxRef} className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Staff Name (Auto-Suggest)
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={expPaidTo}
                    onFocus={() => setStaffMenuOpen(true)}
                    onChange={(e) => {
                      setExpPaidTo(e.target.value);
                      setExpStaffId("");
                      setStaffMenuOpen(true);
                    }}
                    placeholder="Type or click to select a staff member..."
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#0F2942] focus:outline-none"
                  />
                  {staffMenuOpen && filteredStaffSuggestions.length > 0 && (
                    <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-48 overflow-y-auto rounded-xl border border-slate-300 bg-white p-1.5 shadow-lg">
                      <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        Hall Staff Directory
                      </p>
                      {filteredStaffSuggestions.map((staff) => (
                        <button
                          key={staff.id}
                          type="button"
                          onClick={() => handleSelectStaffSuggestion(staff)}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                            expStaffId === staff.id
                              ? "bg-[#0F2942] text-white"
                              : "text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold">
                              {staff.fullName}{" "}
                              <span className="font-normal opacity-75">
                                ({staff.id})
                              </span>
                            </p>
                            <p className="truncate text-[11px] opacity-75">
                              {staff.role} &bull; {staff.salaryType} &bull;{" "}
                              {formatCurrency(staff.defaultSalary)}
                            </p>
                          </div>
                          {staff.status === "Inactive" && (
                            <span className="shrink-0 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                              Inactive
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {selectedStaffObj && (
                  <div className="mt-1.5 flex items-center justify-between rounded-lg border border-emerald-300/80 bg-emerald-50/70 px-2.5 py-1 text-[11px] text-emerald-800">
                    <span>
                      Linked: <strong>{selectedStaffObj.fullName}</strong> (
                      {selectedStaffObj.role} &bull;{" "}
                      {formatCurrency(selectedStaffObj.defaultSalary)})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setExpStaffId("");
                        setExpPaidTo("");
                      }}
                      className="ml-2 font-semibold text-emerald-900 underline cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Description / Title
              </label>
              <input
                type="text"
                value={expTitle}
                onChange={(e) => setExpTitle(e.target.value)}
                placeholder="e.g. January Staff Salary, CEB Electricity Bill, Kitchen Gas"
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#0F2942] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Amount (LKR)
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs font-semibold text-slate-500">
                  LKR
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={expAmount}
                  onChange={(e) =>
                    setExpAmount(sanitizeNumericInput(e.target.value))
                  }
                  placeholder="45000"
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white pr-3 pl-12 text-sm tabular-nums focus:border-[#0F2942] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Payment Method
              </label>
              <Select
                value={expMethod}
                onChange={(e) => setExpMethod(e.target.value as PaymentMethod)}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#0F2942] focus:outline-none"
              >
                <option value="Cash">Cash</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Card">Card</option>
              </Select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Expense Date
              </label>
              <input
                type="date"
                value={expDate}
                onChange={(e) => setExpDate(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#0F2942] focus:outline-none"
              />
            </div>

            {!isStaffSalaryCategory && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Paid To (Vendor)
                </label>
                <input
                  type="text"
                  value={expPaidTo}
                  onChange={(e) => setExpPaidTo(e.target.value)}
                  placeholder="Optional vendor or payee name"
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#0F2942] focus:outline-none"
                />
              </div>
            )}

            <div className={isStaffSalaryCategory ? "" : "sm:col-span-2"}>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Bill / Receipt Reference
              </label>
              <input
                type="text"
                value={expRefNo}
                onChange={(e) => setExpRefNo(e.target.value)}
                placeholder="Optional invoice or receipt number"
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#0F2942] focus:outline-none"
              />
            </div>

            {isStaffSalaryCategory && (
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Linked Event / Booking (Optional &mdash; track who worked which event)
                </label>
                <Select
                  value={expBookingId}
                  onChange={(e) => setExpBookingId(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#0F2942] focus:outline-none"
                >
                  <option value="">No specific event (General / Monthly)</option>
                  {bookings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.id} &bull; {b.eventName} ({b.hall} &bull;{" "}
                      {formatDate(b.eventDate)})
                    </option>
                  ))}
                </Select>
              </div>
            )}

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Notes
              </label>
              <textarea
                rows={2}
                value={expNotes}
                onChange={(e) => setExpNotes(e.target.value)}
                placeholder="Optional notes..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0F2942] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-300/80 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setExpenseModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={savingExpense}>
              {savingExpense
                ? "Saving..."
                : editingExpense
                  ? "Update Expense"
                  : "Save Expense"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Expense Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteExpense}
        loading={deletingExpense}
        title="Delete Expense Record"
        message={`Permanently delete expense ${deleteTarget?.id} (${deleteTarget?.title}) of ${deleteTarget ? formatCurrency(deleteTarget.amount) : ""}?`}
        confirmLabel="Delete Expense"
      />
    </div>
  );
}
