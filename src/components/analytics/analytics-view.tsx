"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Check,
  ChevronDown,
  Download,
  FileText,
  ShieldAlert,
} from "lucide-react";
import type { ReportExportPayload } from "@/lib/export";
import { formatCurrency } from "@/lib/format";
import type { SessionUser } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";

interface AnalyticsResponse {
  role: SessionUser["role"];
  dateRange: { from: string; to: string; label: string };
  summary: {
    totalBookings: number;
    confirmedBookings: number;
    pendingBookings: number;
    holdBookings: number;
    cancelledBookings: number;
    paidBookings: number;
    partialBookings: number;
    unpaidBookings: number;
    totalCollected: number;
    totalExpenses: number;
    netProfit: number;
    outstandingBalance: number;
  };
  monthlyBookings: Array<{
    month: string;
    total: number;
    confirmed: number;
    pending: number;
    cancelled: number;
    nk1: number;
    nk2: number;
  }>;
  monthlyRevenue: Array<{
    month: string;
    collected: number;
    expenses: number;
    profit: number;
    transactions: number;
  }>;
  paymentMethodBreakdown: Array<{ method: string; amount: number }>;
  expenseCategoryBreakdown?: Array<{ category: string; amount: number }>;
  eventTypeDistribution: Array<{ eventType: string; count: number }>;
  hallComparison: Array<{
    hall: string;
    bookings: number;
    revenue: number;
    utilization: number;
  }>;
  bookingsRows: ReportExportPayload["bookingsRows"];
  paymentsRows: ReportExportPayload["paymentsRows"];
  expensesRows?: ReportExportPayload["expensesRows"];
  staffSummaryRows?: ReportExportPayload["staffSummaryRows"];
  staffPaymentsRows?: ReportExportPayload["staffPaymentsRows"];
  customerSummaryRows?: ReportExportPayload["customerSummaryRows"];
}

const RANGE_OPTIONS = [
  { id: "all", label: "All Time" },
  { id: "today", label: "Today" },
  { id: "this_week", label: "This Week" },
  { id: "this_month", label: "This Month" },
  { id: "last_month", label: "Last Month" },
  { id: "this_year", label: "This Year" },
  { id: "custom", label: "Custom Range" },
] as const;

const PIE_COLORS = [
  "#0F2942",
  "#C8A24E",
  "#2B6CB0",
  "#0F766E",
  "#7C3AED",
  "#B45309",
];

export function AnalyticsView({
  user,
  initialData = null,
}: {
  user: SessionUser;
  initialData?: AnalyticsResponse | null;
}) {
  const { showToast } = useToast();
  const [range, setRange] = React.useState<
    "all" | "today" | "this_week" | "this_month" | "last_month" | "this_year" | "custom"
  >("all");
  const [customStart, setCustomStart] = React.useState("");
  const [customEnd, setCustomEnd] = React.useState("");
  const [mobileRangeOpen, setMobileRangeOpen] = React.useState(false);
  const mobileDropdownRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!mobileRangeOpen) return;
    function handleOutside(e: MouseEvent) {
      if (
        mobileDropdownRef.current &&
        !mobileDropdownRef.current.contains(e.target as Node)
      ) {
        setMobileRangeOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileRangeOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [mobileRangeOpen]);
  const [data, setData] = React.useState<AnalyticsResponse | null>(initialData);
  const [loading, setLoading] = React.useState(!initialData);
  const hasMountedRef = React.useRef(false);

  const loadAnalytics = React.useCallback(async () => {
    if (range === "custom" && (!customStart || !customEnd)) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ range });
      if (range === "custom") {
        params.set("start", customStart);
        params.set("end", customEnd);
      }
      const res = await fetch(`/api/analytics?${params.toString()}`);
      if (!res.ok) return;
      const json = (await res.json()) as AnalyticsResponse;
      setData(json);
    } finally {
      setLoading(false);
    }
  }, [range, customStart, customEnd]);

  React.useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      if (initialData) return;
    }
    loadAnalytics();
  }, [loadAnalytics, initialData]);

  function buildExportPayload(): ReportExportPayload | null {
    if (!data) return null;
    return {
      title:
        user.role === "super_admin"
          ? "Complete Financial & Operational Report"
          : "Operational & Payment Summary Report",
      dateRangeLabel: data.dateRange.label,
      generatedBy: `${user.name} (${user.role === "super_admin" ? "Super Admin" : "Admin Owner"})`,
      summary: {
        totalBookings: data.summary.totalBookings,
        confirmedBookings: data.summary.confirmedBookings,
        pendingBookings: data.summary.pendingBookings,
        holdBookings: data.summary.holdBookings,
        cancelledBookings: data.summary.cancelledBookings,
        totalCollected: data.summary.totalCollected,
        totalExpenses: data.summary.totalExpenses,
        netProfit: data.summary.netProfit,
        outstandingBalance: data.summary.outstandingBalance,
      },
      hallComparison: data.hallComparison,
      paymentMethodBreakdown: data.paymentMethodBreakdown,
      expenseCategoryBreakdown: data.expenseCategoryBreakdown,
      bookingsRows: data.bookingsRows,
      paymentsRows: data.paymentsRows,
      expensesRows: data.expensesRows,
      staffSummaryRows: data.staffSummaryRows,
      staffPaymentsRows: data.staffPaymentsRows,
      customerSummaryRows: data.customerSummaryRows,
    };
  }

  async function handleExportPDF() {
    const payload = buildExportPayload();
    if (!payload) return;
    const { exportAnalyticsToPDF } = await import("@/lib/export");
    await exportAnalyticsToPDF(payload);
    showToast("PDF report downloaded.", "success");
  }

  return (
    <div className="space-y-6">
      {/* Filter Bar & Report Exports */}
      <Card>
        <CardContent className="flex flex-col-reverse gap-3 p-5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-4">
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
            <div ref={mobileDropdownRef} className="relative sm:hidden">
              <button
                type="button"
                aria-label="Date range filter"
                aria-expanded={mobileRangeOpen}
                aria-haspopup="listbox"
                onClick={() => setMobileRangeOpen((o) => !o)}
                className="flex h-9 w-full items-center justify-between rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-700 transition-colors focus:border-[#0F2942] focus:bg-white focus:outline-none cursor-pointer"
              >
                <span>
                  {RANGE_OPTIONS.find((opt) => opt.id === range)?.label}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
                    mobileRangeOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {mobileRangeOpen && (
                <div
                  role="listbox"
                  aria-label="Date range options"
                  className="absolute left-0 right-0 top-full z-30 mt-1.5 overflow-hidden rounded-xl border border-slate-300 bg-white p-1 shadow-lg"
                >
                  {RANGE_OPTIONS.map((opt) => {
                    const active = range === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => {
                          setRange(opt.id);
                          setMobileRangeOpen(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? "bg-[#0F2942] text-white"
                            : "text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        <span>{opt.label}</span>
                        {active && <Check className="h-3.5 w-3.5" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="hidden sm:flex sm:flex-wrap sm:items-center sm:gap-2">
              {RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRange(opt.id)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    range === opt.id
                      ? "bg-[#0F2942] text-white shadow-sm"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {range === "custom" && (
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:flex sm:flex-wrap sm:pl-2">
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="h-9 w-full min-w-0 rounded-lg border border-slate-300 px-2.5 text-xs sm:w-auto"
                />
                <span className="text-xs text-slate-400">to</span>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="h-9 w-full min-w-0 rounded-lg border border-slate-300 px-2.5 text-xs sm:w-auto"
                />
              </div>
            )}
          </div>

          <div className="flex w-full items-center sm:w-auto">
            <Button
              variant="outline"
              size="sm"
              className="w-full sm:w-auto"
              onClick={handleExportPDF}
              disabled={!data}
            >
              <FileText className="h-4 w-4 text-rose-600" />
              Export PDF
            </Button>
          </div>
        </CardContent>
      </Card>

      {user.role === "admin_owner" && (
        <div className="flex items-center gap-2.5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-900">
          <ShieldAlert className="h-4 w-4 shrink-0 text-sky-600" />
          <span>
            Viewing Operational Analytics &amp; Permitted Payment Summaries. Full
            system-wide audit controls are restricted to Super Admin.
          </span>
        </div>
      )}

      {/* Financial & Booking KPI Summary */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
        <Card>
          <CardContent className="p-3.5 sm:p-5">
            <p className="text-xs font-medium text-slate-500">
              Total Income (Bookings)
            </p>
            <p className="mt-1 text-lg font-bold text-emerald-700 sm:text-2xl tabular-nums">
              {loading || !data
                ? "..."
                : formatCurrency(data.summary.totalCollected)}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              Actual recorded booking collections
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-3.5 sm:p-5">
            <p className="text-xs font-medium text-slate-500">
              Total Expenses &amp; Salaries
            </p>
            <p className="mt-1 text-lg font-bold text-rose-700 sm:text-2xl tabular-nums">
              {loading || !data
                ? "..."
                : formatCurrency(data.summary.totalExpenses)}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              Salaries, utilities, catering &amp; hall costs
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-3.5 sm:p-5">
            <p className="text-xs font-medium text-slate-500">Net Profit</p>
            <p
              className={`mt-1 text-lg font-bold sm:text-2xl tabular-nums ${
                (data?.summary.netProfit ?? 0) >= 0
                  ? "text-emerald-700"
                  : "text-rose-700"
              }`}
            >
              {loading || !data
                ? "..."
                : formatCurrency(data.summary.netProfit)}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              Total Income minus Total Expenses
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-3.5 sm:p-5">
            <p className="text-xs font-medium text-slate-500">
              Hold / Balance Payment
            </p>
            <p className="mt-1 text-lg font-bold text-amber-700 sm:text-2xl tabular-nums">
              {loading || !data
                ? "..."
                : formatCurrency(data.summary.outstandingBalance)}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              Paid: {data?.summary.paidBookings ?? 0} &bull; Partial:{" "}
              {data?.summary.partialBookings ?? 0} &bull; Unpaid:{" "}
              {data?.summary.unpaidBookings ?? 0}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-3.5 sm:p-5">
            <p className="text-xs font-medium text-slate-500">
              Total Bookings ({data?.dateRange.label ?? "..."})
            </p>
            <p className="mt-1 text-lg font-bold text-[#0F2942] sm:text-2xl tabular-nums">
              {loading || !data ? "..." : data.summary.totalBookings}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              Confirmed: {data?.summary.confirmedBookings ?? 0} &bull; Pending:{" "}
              {data?.summary.pendingBookings ?? 0}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-3.5 sm:p-5">
            <p className="text-xs font-medium text-slate-500">
              Cancelled Reservations
            </p>
            <p className="mt-1 text-lg font-bold text-rose-700 sm:text-2xl tabular-nums">
              {loading || !data ? "..." : data.summary.cancelledBookings}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              Hold reservations: {data?.summary.holdBookings ?? 0}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 1: Monthly Booking Trends & Monthly Actual Collections */}
      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Monthly Booking Trends</CardTitle>
            <CardDescription>
              Confirmed, pending, and cancelled bookings by month
            </CardDescription>
          </CardHeader>
          <CardContent className="h-80 pl-3 sm:pl-6">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={data?.monthlyBookings ?? []}
                margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis width={28} allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line
                  type="monotone"
                  dataKey="total"
                  name="Total"
                  stroke="#0F2942"
                  strokeWidth={2.5}
                />
                <Line
                  type="monotone"
                  dataKey="confirmed"
                  name="Confirmed"
                  stroke="#059669"
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="pending"
                  name="Pending"
                  stroke="#C8A24E"
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="cancelled"
                  name="Cancelled"
                  stroke="#e11d48"
                  strokeWidth={1.8}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Monthly Income vs Expenses (LKR)</CardTitle>
            <CardDescription>
              Actual recorded booking collections compared against expenses &amp; salaries
            </CardDescription>
          </CardHeader>
          <CardContent className="h-80 pl-3 sm:pl-6">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data?.monthlyRevenue ?? []}
                margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis
                  width={42}
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`}
                />
                <Tooltip
                  formatter={(value) => formatCurrency(Number(value))}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar
                  dataKey="collected"
                  name="Income (LKR)"
                  fill="#0F2942"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="expenses"
                  name="Expenses (LKR)"
                  fill="#e11d48"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 2: Event Type Distribution & NK1 vs NK2 Hall Comparison */}
      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Event Type Distribution</CardTitle>
            <CardDescription>
              Breakdown across Tamil Wedding, Christian Wedding, Birthday, Puberty &amp; Other Events
            </CardDescription>
          </CardHeader>
          <CardContent className="h-80">
            {!data || data.eventTypeDistribution.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-500">
                No event bookings in this period.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.eventTypeDistribution}
                    dataKey="count"
                    nameKey="eventType"
                    cx="50%"
                    cy="50%"
                    innerRadius={62}
                    outerRadius={105}
                    paddingAngle={3}
                  >
                    {data.eventTypeDistribution.map((entry, idx) => (
                      <Cell
                        key={entry.eventType}
                        fill={PIE_COLORS[idx % PIE_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Hall Performance - NK1 vs NK2</CardTitle>
            <CardDescription>
              Monthly comparative booking trends and revenue split
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(data?.hallComparison ?? []).map((h) => (
                <div
                  key={h.hall}
                  className="rounded-xl border border-slate-300 bg-slate-50 p-3.5"
                >
                  <div className="flex items-center justify-between">
                    <Badge variant="gold">Hall {h.hall}</Badge>
                    <span className="text-xs font-semibold text-slate-500">
                      {h.utilization}% util.
                    </span>
                  </div>
                  <p className="mt-2 text-lg font-bold text-[#0F2942]">
                    {h.bookings} Bookings
                  </p>
                  <p className="text-xs font-medium text-emerald-700">
                    Collected: {formatCurrency(h.revenue)}
                  </p>
                </div>
              ))}
            </div>

            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data?.monthlyBookings ?? []}
                  margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis width={28} allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    dataKey="nk1"
                    name="Hall NK1"
                    fill="#0F2942"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="nk2"
                    name="Hall NK2"
                    fill="#C8A24E"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Payment Method Breakdown Card */}
      <Card>
        <CardHeader className="flex-col gap-3 space-y-0 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Payment Method Breakdown</CardTitle>
            <CardDescription>
              Actual recorded collections grouped by Cash, Card, and Bank Transfer
            </CardDescription>
          </div>
          <Button
            variant="primary"
            size="sm"
            className="self-start shrink-0 whitespace-nowrap sm:self-auto"
            onClick={handleExportPDF}
            disabled={!data}
          >
            <Download className="h-3.5 w-3.5" />
            Download PDF Ledger
          </Button>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-3">
            {(data?.paymentMethodBreakdown ?? []).map((item) => (
              <div
                key={item.method}
                className="rounded-xl border border-slate-300 bg-slate-50/70 p-4"
              >
                <p className="text-xs font-semibold text-slate-500">
                  {item.method}
                </p>
                <p className="mt-1 text-xl font-bold text-[#0F2942]">
                  {formatCurrency(item.amount)}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
