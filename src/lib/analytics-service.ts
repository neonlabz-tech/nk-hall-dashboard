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

  if (range === "all") {
    return { from: "", to: "", label: "All Time" };
  }
  if (range === "today") {
    const today = fmt(now);
    return { from: today, to: today, label: "Today" };
  }
  if (range === "this_week") {
    const dayOfWeek = now.getDay(); // 0 = Sun, 1 = Mon, ...
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(now);
    monday.setDate(now.getDate() + diffToMonday);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    return { from: fmt(monday), to: fmt(sunday), label: "This Week" };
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
  range = "all",
  start?: string,
  end?: string
) {
  const bounds = resolveAnalyticsDateBounds(range, start, end);
  const cols = await getCollections();

  const bookingFilter =
    bounds.from && bounds.to
      ? { eventDate: { $gte: bounds.from, $lte: bounds.to } }
      : {};
  const paymentFilter =
    bounds.from && bounds.to
      ? { paymentDate: { $gte: bounds.from, $lte: bounds.to } }
      : {};
  const expenseFilter =
    bounds.from && bounds.to
      ? { expenseDate: { $gte: bounds.from, $lte: bounds.to } }
      : {};

  const [
    rawBookings,
    rawPayments,
    rawExpenses,
    allBookingHalls,
    rawStaffs,
    rawCustomers,
  ] = await Promise.all([
    cols.bookings.find(bookingFilter).sort({ eventDate: -1 }).toArray(),
    cols.payments.find(paymentFilter).sort({ paymentDate: -1 }).toArray(),
    cols.expenses.find(expenseFilter).sort({ expenseDate: -1, createdAt: -1 }).toArray(),
    cols.bookings.find({}, { projection: { id: 1, hall: 1 } }).toArray(),
    cols.staffs.find({}).sort({ fullName: 1 }).toArray(),
    cols.customers.find({}).toArray(),
  ]);

  const filteredBookings = rawBookings.map(stripMongoId);
  // Financial analytics strictly use actual recorded payments & expenses
  const filteredPayments = rawPayments.map(stripMongoId);
  const filteredExpenses = rawExpenses.map(stripMongoId);
  const allStaffs = rawStaffs.map(stripMongoId);
  const allCustomers = rawCustomers.map(stripMongoId);

  const activeBookings = filteredBookings.filter(
    (b) => b.bookingStatus !== "Cancelled"
  );

  const totalCollected = filteredPayments.reduce(
    (sum, p) => sum + p.paymentAmount,
    0
  );
  const totalExpenses = filteredExpenses.reduce(
    (sum, e) => sum + e.amount,
    0
  );
  const netProfit = totalCollected - totalExpenses;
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
    totalExpenses,
    netProfit,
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
    const monthExpenses = filteredExpenses.filter(
      (e) => e.expenseDate.slice(5, 7) === mm
    );
    const collected = monthPayments.reduce(
      (sum, p) => sum + p.paymentAmount,
      0
    );
    const expenses = monthExpenses.reduce((sum, e) => sum + e.amount, 0);
    return {
      month,
      collected,
      expenses,
      profit: collected - expenses,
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
  const hallByBookingId = new Map(allBookingHalls.map((b) => [b.id, b.hall]));

  const nk1Revenue = filteredPayments
    .filter((p) => hallByBookingId.get(p.bookingId) === "NK1")
    .reduce((sum, p) => sum + p.paymentAmount, 0);
  const nk2Revenue = filteredPayments
    .filter((p) => hallByBookingId.get(p.bookingId) === "NK2")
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

  const expenseCategoryTotals = new Map<string, number>();
  for (const e of filteredExpenses) {
    expenseCategoryTotals.set(
      e.category,
      (expenseCategoryTotals.get(e.category) || 0) + e.amount
    );
  }
  const expenseCategoryBreakdown = Array.from(
    expenseCategoryTotals.entries()
  ).map(([category, amount]) => ({ category, amount }));

  const staffById = new Map(allStaffs.map((s) => [s.id, s]));
  const staffExpensesInPeriod = filteredExpenses.filter((e) => Boolean(e.staffId));

  const staffSummaryRows = allStaffs.map((s) => {
    const payments = staffExpensesInPeriod.filter((e) => e.staffId === s.id);
    const paidInPeriod = payments.reduce((sum, e) => sum + e.amount, 0);
    const eventsWorked = new Set(
      payments.map((e) => e.bookingId).filter(Boolean)
    ).size;
    return {
      staffId: s.id,
      fullName: s.fullName,
      role: s.role,
      phone1: s.phone1,
      salaryType: s.salaryType,
      defaultSalary: s.defaultSalary,
      status: s.status,
      paymentCount: payments.length,
      eventsWorked,
      paidInPeriod,
    };
  });

  const staffPaymentsRows = staffExpensesInPeriod.map((e) => {
    const st = e.staffId ? staffById.get(e.staffId) : undefined;
    return {
      expenseId: e.id,
      expenseDate: e.expenseDate,
      staffId: e.staffId || "-",
      staffName: e.staffName || st?.fullName || e.paidTo || "-",
      staffRole: st?.role || "-",
      title: e.title,
      bookingLabel: e.bookingLabel || "-",
      paymentMethod: e.paymentMethod,
      amount: e.amount,
      notes: e.notes || "-",
    };
  });

  const expensesRows = filteredExpenses.map((e) => ({
    expenseId: e.id,
    expenseDate: e.expenseDate,
    category: e.category,
    title: e.title,
    paidTo: e.staffName || e.paidTo || "-",
    bookingLabel: e.bookingLabel || "-",
    paymentMethod: e.paymentMethod,
    referenceNo: e.referenceNo || "-",
    amount: e.amount,
    notes: e.notes || "-",
  }));

  const customerById = new Map(allCustomers.map((c) => [c.id, c]));
  const periodCustomerIds = new Set<string>();
  for (const b of filteredBookings) periodCustomerIds.add(b.customerId);
  for (const p of filteredPayments) periodCustomerIds.add(p.customerId);

  const customerSummaryRows = Array.from(periodCustomerIds)
    .map((cid) => {
      const c = customerById.get(cid);
      const custBookings = filteredBookings.filter((b) => b.customerId === cid);
      const custPayments = filteredPayments.filter((p) => p.customerId === cid);
      const activeCustBookings = custBookings.filter(
        (b) => b.bookingStatus !== "Cancelled"
      );
      const totalBilled = activeCustBookings.reduce(
        (sum, b) => sum + b.totalAmount,
        0
      );
      const totalPaid = custPayments.reduce(
        (sum, p) => sum + p.paymentAmount,
        0
      );
      const remainingBalance = activeCustBookings.reduce(
        (sum, b) => sum + b.remainingBalance,
        0
      );
      return {
        customerId: cid,
        fullName:
          c?.fullName ||
          custBookings[0]?.customerName ||
          custPayments[0]?.customerName ||
          cid,
        phone1: c?.phone1 || custBookings[0]?.contactInfo || "-",
        bookingsCount: custBookings.length,
        totalBilled,
        totalPaid,
        remainingBalance,
      };
    })
    .sort((a, b) => b.totalPaid - a.totalPaid);

  return {
    role,
    dateRange: bounds,
    summary,
    monthlyBookings,
    monthlyRevenue,
    paymentMethodBreakdown,
    expenseCategoryBreakdown,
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
    expensesRows,
    staffSummaryRows,
    staffPaymentsRows,
    customerSummaryRows,
  };
}
