import { getCollections, stripMongoId } from "@/lib/db";
import type { UserRole } from "@/types";

export function resolveAnalyticsDateBounds(
  range: string,
  start?: string,
  end?: string
) {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  if (range === "today") {
    const today = fmt(now);
    return { from: today, to: today, label: "Today" };
  }
  if (range === "this_month") {
    const from = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-01`;
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return { from, to: fmt(lastDay), label: "This Month" };
  }
  if (range === "last_month") {
    const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const last = new Date(now.getFullYear(), now.getMonth(), 0);
    return { from: fmt(first), to: fmt(last), label: "Last Month" };
  }
  if (range === "custom" && start && end) {
    return { from: start, to: end, label: `${start} to ${end}` };
  }
  return {
    from: `${now.getFullYear()}-01-01`,
    to: `${now.getFullYear()}-12-31`,
    label: `Year ${now.getFullYear()}`,
  };
}

export async function buildAnalyticsData(
  role: UserRole,
  range = "this_year",
  start?: string,
  end?: string
) {
  const bounds = resolveAnalyticsDateBounds(range, start, end);
  const cols = await getCollections();

  const [rawBookings, rawPayments] = await Promise.all([
    cols.bookings
      .find({ eventDate: { $gte: bounds.from, $lte: bounds.to } })
      .toArray(),
    cols.payments
      .find({ paymentDate: { $gte: bounds.from, $lte: bounds.to } })
      .toArray(),
  ]);

  const filteredBookings = rawBookings.map(stripMongoId);
  // Financial analytics strictly use actual recorded payments
  const filteredPayments = rawPayments.map(stripMongoId);

  const activeBookings = filteredBookings.filter(
    (b) => b.bookingStatus !== "Cancelled"
  );

  const totalCollected = filteredPayments.reduce(
    (sum, p) => sum + p.paymentAmount,
    0
  );
  const outstandingBalance = activeBookings.reduce(
    (sum, b) => sum + b.remainingBalance,
    0
  );

  const summary = {
    totalBookings: filteredBookings.length,
    confirmedBookings: filteredBookings.filter(
      (b) => b.bookingStatus === "Confirmed"
    ).length,
    pendingBookings: filteredBookings.filter(
      (b) => b.bookingStatus === "Pending"
    ).length,
    holdBookings: filteredBookings.filter((b) => b.bookingStatus === "Hold")
      .length,
    cancelledBookings: filteredBookings.filter(
      (b) => b.bookingStatus === "Cancelled"
    ).length,
    paidBookings: activeBookings.filter((b) => b.paymentStatus === "Paid")
      .length,
    partialBookings: activeBookings.filter((b) => b.paymentStatus === "Partial")
      .length,
    unpaidBookings: activeBookings.filter((b) => b.paymentStatus === "Unpaid")
      .length,
    totalCollected,
    outstandingBalance,
  };

  const monthNames = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];

  const monthlyBookings = monthNames.map((month, idx) => {
    const mm = String(idx + 1).padStart(2, "0");
    const monthBookings = filteredBookings.filter(
      (b) => b.eventDate.slice(5, 7) === mm
    );
    return {
      month,
      total: monthBookings.length,
      confirmed: monthBookings.filter((b) => b.bookingStatus === "Confirmed")
        .length,
      pending: monthBookings.filter((b) => b.bookingStatus === "Pending")
        .length,
      cancelled: monthBookings.filter((b) => b.bookingStatus === "Cancelled")
        .length,
      nk1: monthBookings.filter(
        (b) => b.hall === "NK1" && b.bookingStatus !== "Cancelled"
      ).length,
      nk2: monthBookings.filter(
        (b) => b.hall === "NK2" && b.bookingStatus !== "Cancelled"
      ).length,
    };
  });

  const monthlyRevenue = monthNames.map((month, idx) => {
    const mm = String(idx + 1).padStart(2, "0");
    const monthPayments = filteredPayments.filter(
      (p) => p.paymentDate.slice(5, 7) === mm
    );
    const collected = monthPayments.reduce(
      (sum, p) => sum + p.paymentAmount,
      0
    );
    return {
      month,
      collected,
      transactions: monthPayments.length,
    };
  });

  const methodTotals: Record<string, number> = {
    Cash: 0,
    Card: 0,
    "Bank Transfer": 0,
  };
  for (const p of filteredPayments) {
    methodTotals[p.paymentMethod] =
      (methodTotals[p.paymentMethod] || 0) + p.paymentAmount;
  }
  const paymentMethodBreakdown = Object.entries(methodTotals).map(
    ([method, amount]) => ({ method, amount })
  );

  const eventTypeCounts = new Map<string, number>();
  for (const b of filteredBookings) {
    eventTypeCounts.set(b.eventType, (eventTypeCounts.get(b.eventType) || 0) + 1);
  }
  const eventTypeDistribution = Array.from(eventTypeCounts.entries()).map(
    ([eventType, count]) => ({ eventType, count })
  );

  const nk1Bookings = activeBookings.filter((b) => b.hall === "NK1");
  const nk2Bookings = activeBookings.filter((b) => b.hall === "NK2");
  const nk1Ids = new Set(nk1Bookings.map((b) => b.id));
  const nk2Ids = new Set(nk2Bookings.map((b) => b.id));

  const nk1Revenue = filteredPayments
    .filter((p) => nk1Ids.has(p.bookingId))
    .reduce((sum, p) => sum + p.paymentAmount, 0);
  const nk2Revenue = filteredPayments
    .filter((p) => nk2Ids.has(p.bookingId))
    .reduce((sum, p) => sum + p.paymentAmount, 0);

  const hallComparison = [
    {
      hall: "NK1",
      bookings: nk1Bookings.length,
      revenue: nk1Revenue,
      utilization: Math.min(100, Math.round((nk1Bookings.length / 30) * 100)),
    },
    {
      hall: "NK2",
      bookings: nk2Bookings.length,
      revenue: nk2Revenue,
      utilization: Math.min(100, Math.round((nk2Bookings.length / 30) * 100)),
    },
  ];

  return {
    role,
    dateRange: bounds,
    summary,
    monthlyBookings,
    monthlyRevenue,
    paymentMethodBreakdown,
    eventTypeDistribution,
    hallComparison,
    bookingsRows: filteredBookings.map((b) => ({
      bookingId: b.id,
      customerName: b.customerName,
      eventType: b.eventType,
      hall: b.hall,
      eventDate: b.eventDate,
      totalAmount: b.totalAmount,
      totalPaid: b.totalPaid,
      remainingBalance: b.remainingBalance,
      paymentStatus: b.paymentStatus,
      bookingStatus: b.bookingStatus,
    })),
    paymentsRows: filteredPayments.map((p) => ({
      paymentId: p.id,
      bookingId: p.bookingId,
      customerName: p.customerName,
      paymentAmount: p.paymentAmount,
      paymentType: p.paymentType,
      paymentMethod: p.paymentMethod,
      paymentDate: p.paymentDate,
    })),
  };
}
