import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { formatCurrency } from "@/lib/format";

// Brand palette strictly derived from NK Function Hall logo (Maroon) + Gold/Yellow
const MAROON: [number, number, number] = [123, 6, 19]; // #7B0613
const GOLD: [number, number, number] = [200, 162, 78]; // #C8A24E
const CREAM: [number, number, number] = [252, 249, 242]; // #FCF9F2
const GOLD_SOFT: [number, number, number] = [245, 236, 214]; // #F5ECD6
const BORDER_GOLD: [number, number, number] = [216, 196, 152]; // #D8C498
const TEXT_DARK: [number, number, number] = [35, 24, 24];
const TEXT_MUTED: [number, number, number] = [110, 92, 85];
const WHITE: [number, number, number] = [255, 255, 255];

let cachedLogoDataUrl: string | null | undefined;

async function loadLogoDataUrl(): Promise<string | null> {
  if (cachedLogoDataUrl !== undefined) return cachedLogoDataUrl;
  if (typeof window === "undefined") return null;
  try {
    const res = await fetch("/images/nk-logo.png");
    if (!res.ok) {
      cachedLogoDataUrl = null;
      return null;
    }
    const blob = await res.blob();
    const dataUrl = await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
    cachedLogoDataUrl = dataUrl;
    return dataUrl;
  } catch {
    cachedLogoDataUrl = null;
    return null;
  }
}

function getLastTableY(doc: jsPDF, fallback: number): number {
  return (
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? fallback
  );
}

function drawBanner(
  doc: jsPDF,
  logoDataUrl: string | null,
  heading: string,
  subtitle: string
): void {
  doc.setFillColor(...MAROON);
  doc.rect(0, 0, 297, 27, "F");
  doc.setFillColor(...GOLD);
  doc.rect(0, 27, 297, 1.8, "F");

  let titleX = 14;
  if (logoDataUrl) {
    doc.setFillColor(...WHITE);
    doc.roundedRect(12, 3.5, 20, 20, 2.5, 2.5, "F");
    doc.addImage(logoDataUrl, "PNG", 13, 4.5, 18, 18);
    titleX = 37;
  }

  doc.setTextColor(...WHITE);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text(heading, titleX, 13.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...GOLD);
  doc.text(subtitle, titleX, 21);
}

function startSection(
  doc: jsPDF,
  currentY: number,
  title: string,
  subtitle?: string,
  minSpaceNeeded = 38
): number {
  let y = currentY;
  if (y > 200 - minSpaceNeeded) {
    doc.addPage("a4", "landscape");
    y = 16;
  }

  doc.setFillColor(...GOLD);
  doc.rect(12, y - 4, 2.5, subtitle ? 9.5 : 6, "F");

  doc.setTextColor(...MAROON);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(title, 17, y);

  if (subtitle) {
    doc.setTextColor(...TEXT_MUTED);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(subtitle, 17, y + 4.5);
  }

  const lineY = subtitle ? y + 7 : y + 2.5;
  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.4);
  doc.line(12, lineY, 285, lineY);

  return lineY + 3.5;
}

function addPageFooters(doc: jsPDF, periodLabel: string): void {
  const totalPages = doc.getNumberOfPages();
  const generatedAt = new Date().toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(...BORDER_GOLD);
    doc.setLineWidth(0.3);
    doc.line(12, 200, 285, 200);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...TEXT_MUTED);
    doc.text(
      `NK Function Hall  |  Period: ${periodLabel}  |  Generated: ${generatedAt}`,
      12,
      205
    );
    doc.setTextColor(...MAROON);
    doc.setFont("helvetica", "bold");
    doc.text(`Page ${i} of ${totalPages}`, 285, 205, { align: "right" });
  }
}

export interface ReportExportPayload {
  title: string;
  dateRangeLabel: string;
  generatedBy: string;
  summary: {
    totalBookings: number;
    confirmedBookings: number;
    pendingBookings: number;
    holdBookings?: number;
    cancelledBookings: number;
    totalCollected: number;
    totalExpenses?: number;
    netProfit?: number;
    outstandingBalance: number;
  };
  hallComparison?: Array<{
    hall: string;
    bookings: number;
    revenue: number;
    utilization: number;
  }>;
  paymentMethodBreakdown?: Array<{
    method: string;
    amount: number;
  }>;
  expenseCategoryBreakdown?: Array<{
    category: string;
    amount: number;
  }>;
  bookingsRows: Array<{
    bookingId: string;
    customerName: string;
    eventType: string;
    hall: string;
    eventDate: string;
    totalAmount: number;
    totalPaid: number;
    remainingBalance: number;
    paymentStatus: string;
    bookingStatus: string;
  }>;
  paymentsRows: Array<{
    paymentId: string;
    bookingId: string;
    customerName: string;
    paymentAmount: number;
    paymentType: string;
    paymentMethod: string;
    paymentDate: string;
  }>;
  expensesRows?: Array<{
    expenseId: string;
    expenseDate: string;
    category: string;
    title: string;
    paidTo: string;
    bookingLabel: string;
    paymentMethod: string;
    referenceNo: string;
    amount: number;
    notes: string;
  }>;
  staffSummaryRows?: Array<{
    staffId: string;
    fullName: string;
    role: string;
    phone1: string;
    salaryType: string;
    defaultSalary: number;
    status: string;
    paymentCount: number;
    eventsWorked: number;
    paidInPeriod: number;
  }>;
  staffPaymentsRows?: Array<{
    expenseId: string;
    expenseDate: string;
    staffId: string;
    staffName: string;
    staffRole: string;
    title: string;
    bookingLabel: string;
    paymentMethod: string;
    amount: number;
    notes: string;
  }>;
  customerSummaryRows?: Array<{
    customerId: string;
    fullName: string;
    phone1: string;
    bookingsCount: number;
    totalBilled: number;
    totalPaid: number;
    remainingBalance: number;
  }>;
}

const baseTableStyles = {
  fontSize: 8,
  cellPadding: 2.5,
  textColor: TEXT_DARK,
  lineColor: BORDER_GOLD,
  lineWidth: 0.2,
};

const maroonHead = {
  fillColor: MAROON,
  textColor: WHITE,
  fontStyle: "bold" as const,
};

const goldHead = {
  fillColor: GOLD,
  textColor: MAROON,
  fontStyle: "bold" as const,
};

export async function exportAnalyticsToPDF(
  payload: ReportExportPayload
): Promise<void> {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });
  const logoDataUrl = await loadLogoDataUrl();

  drawBanner(
    doc,
    logoDataUrl,
    "NK Function Hall — Complete Business, Finance & Staff Report",
    `${payload.title}  |  Selected Period: ${payload.dateRangeLabel}  |  Generated by: ${payload.generatedBy}`
  );

  // 1. Executive Summary
  let y = startSection(
    doc,
    37,
    "1. Executive Summary",
    `Financial totals & booking counts strictly for ${payload.dateRangeLabel}`
  );

  const totalExpenses = payload.summary.totalExpenses ?? 0;
  const netProfit =
    payload.summary.netProfit ?? payload.summary.totalCollected - totalExpenses;

  autoTable(doc, {
    startY: y,
    margin: { left: 12, right: 12, bottom: 16 },
    head: [
      [
        "Total Bookings",
        "Confirmed",
        "Pending",
        "Hold",
        "Cancelled",
        "Total Income",
        "Total Expenses",
        "Net Profit",
        "Outstanding Balances",
      ],
    ],
    body: [
      [
        String(payload.summary.totalBookings),
        String(payload.summary.confirmedBookings),
        String(payload.summary.pendingBookings),
        String(payload.summary.holdBookings ?? 0),
        String(payload.summary.cancelledBookings),
        formatCurrency(payload.summary.totalCollected),
        formatCurrency(totalExpenses),
        formatCurrency(netProfit),
        formatCurrency(payload.summary.outstandingBalance),
      ],
    ],
    headStyles: maroonHead,
    styles: { ...baseTableStyles, fontSize: 8.5, halign: "center" },
    bodyStyles: { fillColor: CREAM, fontStyle: "bold" },
  });

  // 2. Hall Performance, Payment Methods & Expense Categories
  y = startSection(
    doc,
    getLastTableY(doc, 60) + 10,
    "2. Category & Hall Breakdowns",
    "NK1 vs NK2 utilization, income by payment method, and expenses by category",
    45
  );

  const hallRows = (payload.hallComparison ?? []).map((h) => [
    `Hall ${h.hall}`,
    String(h.bookings),
    `${h.utilization}%`,
    formatCurrency(h.revenue),
  ]);
  const methodRows = (payload.paymentMethodBreakdown ?? []).map((m) => [
    m.method,
    formatCurrency(m.amount),
  ]);
  const expCatRows = (payload.expenseCategoryBreakdown ?? []).map((c) => [
    c.category,
    formatCurrency(c.amount),
  ]);

  if (hallRows.length > 0) {
    autoTable(doc, {
      startY: y,
      margin: { left: 12, right: 12, bottom: 16 },
      head: [["Hall", "Active Bookings", "Utilization", "Collected Revenue"]],
      body: hallRows,
      headStyles: goldHead,
      alternateRowStyles: { fillColor: CREAM },
      styles: baseTableStyles,
      columnStyles: {
        1: { halign: "center" },
        2: { halign: "center" },
        3: { halign: "right", fontStyle: "bold" },
      },
    });
    y = getLastTableY(doc, y + 20) + 5;
  }

  if (methodRows.length > 0 || expCatRows.length > 0) {
    const startSplitY = y;
    if (methodRows.length > 0) {
      autoTable(doc, {
        startY: startSplitY,
        margin: { left: 12, right: 155, bottom: 16 },
        head: [["Income by Payment Method", "Collected Amount"]],
        body: methodRows,
        headStyles: goldHead,
        alternateRowStyles: { fillColor: CREAM },
        styles: baseTableStyles,
        columnStyles: { 1: { halign: "right", fontStyle: "bold" } },
      });
    }
    const leftEndY = getLastTableY(doc, startSplitY);

    if (expCatRows.length > 0) {
      autoTable(doc, {
        startY: startSplitY,
        margin: { left: 152, right: 12, bottom: 16 },
        head: [["Expenses by Category", "Total Spent"]],
        body: expCatRows,
        headStyles: goldHead,
        alternateRowStyles: { fillColor: CREAM },
        styles: baseTableStyles,
        columnStyles: { 1: { halign: "right", fontStyle: "bold" } },
      });
    }
    const rightEndY = getLastTableY(doc, startSplitY);
    y = Math.max(leftEndY, rightEndY) + 10;
  } else {
    y = getLastTableY(doc, y) + 10;
  }

  // 3. Bookings Summary
  y = startSection(
    doc,
    y,
    `3. Bookings Summary (${payload.bookingsRows.length})`,
    `All hall bookings with event date inside ${payload.dateRangeLabel}`
  );

  const totalBookingValue = payload.bookingsRows.reduce(
    (s, r) => s + r.totalAmount,
    0
  );
  const totalBookingPaid = payload.bookingsRows.reduce(
    (s, r) => s + r.totalPaid,
    0
  );
  const totalBookingBal = payload.bookingsRows.reduce(
    (s, r) => s + r.remainingBalance,
    0
  );

  autoTable(doc, {
    startY: y,
    margin: { left: 12, right: 12, bottom: 16 },
    head: [
      [
        "Booking ID",
        "Customer",
        "Event Type",
        "Hall",
        "Event Date",
        "Total Amount",
        "Paid",
        "Balance",
        "Payment",
        "Status",
      ],
    ],
    body:
      payload.bookingsRows.length > 0
        ? [
            ...payload.bookingsRows.map((row) => [
              row.bookingId,
              row.customerName,
              row.eventType,
              row.hall,
              row.eventDate,
              formatCurrency(row.totalAmount),
              formatCurrency(row.totalPaid),
              formatCurrency(row.remainingBalance),
              row.paymentStatus,
              row.bookingStatus,
            ]),
            [
              "TOTAL",
              `${payload.bookingsRows.length} Booking(s)`,
              "",
              "",
              "",
              formatCurrency(totalBookingValue),
              formatCurrency(totalBookingPaid),
              formatCurrency(totalBookingBal),
              "",
              "",
            ],
          ]
        : [["No bookings found for the selected date range.", "", "", "", "", "", "", "", "", ""]],
    headStyles: maroonHead,
    alternateRowStyles: { fillColor: CREAM },
    styles: baseTableStyles,
    columnStyles: {
      3: { halign: "center" },
      5: { halign: "right" },
      6: { halign: "right" },
      7: { halign: "right" },
    },
    didParseCell: (data) => {
      if (
        payload.bookingsRows.length > 0 &&
        data.section === "body" &&
        data.row.index === payload.bookingsRows.length
      ) {
        data.cell.styles.fillColor = GOLD_SOFT;
        data.cell.styles.fontStyle = "bold";
        data.cell.styles.textColor = MAROON;
      }
    },
  });

  // 4. Recorded Payments Ledger
  y = startSection(
    doc,
    getLastTableY(doc, 100) + 10,
    `4. Recorded Payments Ledger (${payload.paymentsRows.length})`,
    `Actual booking payments received inside ${payload.dateRangeLabel}`
  );

  autoTable(doc, {
    startY: y,
    margin: { left: 12, right: 12, bottom: 16 },
    head: [
      [
        "Payment ID",
        "Payment Date",
        "Booking ID",
        "Customer",
        "Type",
        "Method",
        "Amount",
      ],
    ],
    body:
      payload.paymentsRows.length > 0
        ? [
            ...payload.paymentsRows.map((p) => [
              p.paymentId,
              p.paymentDate,
              p.bookingId,
              p.customerName,
              p.paymentType,
              p.paymentMethod,
              formatCurrency(p.paymentAmount),
            ]),
            [
              "TOTAL",
              "",
              "",
              `${payload.paymentsRows.length} Payment(s)`,
              "",
              "",
              formatCurrency(payload.summary.totalCollected),
            ],
          ]
        : [["No payments recorded for the selected date range.", "", "", "", "", "", ""]],
    headStyles: goldHead,
    alternateRowStyles: { fillColor: CREAM },
    styles: baseTableStyles,
    columnStyles: { 6: { halign: "right", fontStyle: "bold" } },
    didParseCell: (data) => {
      if (
        payload.paymentsRows.length > 0 &&
        data.section === "body" &&
        data.row.index === payload.paymentsRows.length
      ) {
        data.cell.styles.fillColor = GOLD_SOFT;
        data.cell.styles.fontStyle = "bold";
        data.cell.styles.textColor = MAROON;
      }
    },
  });

  // 5. All Expenses & Salaries Ledger
  const expensesRows = payload.expensesRows ?? [];
  y = startSection(
    doc,
    getLastTableY(doc, 100) + 10,
    `5. Expenses & Salaries Ledger (${expensesRows.length})`,
    `All hall expenses and staff salaries recorded inside ${payload.dateRangeLabel}`
  );

  autoTable(doc, {
    startY: y,
    margin: { left: 12, right: 12, bottom: 16 },
    head: [
      [
        "Expense ID",
        "Date",
        "Category",
        "Description",
        "Paid To",
        "Linked Event",
        "Method",
        "Ref",
        "Amount",
      ],
    ],
    body:
      expensesRows.length > 0
        ? [
            ...expensesRows.map((e) => [
              e.expenseId,
              e.expenseDate,
              e.category,
              e.title,
              e.paidTo,
              e.bookingLabel,
              e.paymentMethod,
              e.referenceNo,
              formatCurrency(e.amount),
            ]),
            [
              "TOTAL",
              "",
              "",
              `${expensesRows.length} Expense(s)`,
              "",
              "",
              "",
              "",
              formatCurrency(totalExpenses),
            ],
          ]
        : [["No expenses recorded for the selected date range.", "", "", "", "", "", "", "", ""]],
    headStyles: maroonHead,
    alternateRowStyles: { fillColor: CREAM },
    styles: baseTableStyles,
    columnStyles: { 8: { halign: "right", fontStyle: "bold" } },
    didParseCell: (data) => {
      if (
        expensesRows.length > 0 &&
        data.section === "body" &&
        data.row.index === expensesRows.length
      ) {
        data.cell.styles.fillColor = GOLD_SOFT;
        data.cell.styles.fontStyle = "bold";
        data.cell.styles.textColor = MAROON;
      }
    },
  });

  // 6. Staff Summary & Pay Totals
  const staffSummaryRows = payload.staffSummaryRows ?? [];
  const totalStaffPaid = staffSummaryRows.reduce(
    (s, r) => s + r.paidInPeriod,
    0
  );
  y = startSection(
    doc,
    getLastTableY(doc, 100) + 10,
    `6. Staff Summary & Pay Totals (${staffSummaryRows.length})`,
    `Hall staff directory with payments & events worked inside ${payload.dateRangeLabel}`
  );

  autoTable(doc, {
    startY: y,
    margin: { left: 12, right: 12, bottom: 16 },
    head: [
      [
        "Staff ID",
        "Name",
        "Role",
        "Phone",
        "Pay Type",
        "Default Rate",
        "Status",
        "Payments",
        "Events",
        "Paid (Period)",
      ],
    ],
    body:
      staffSummaryRows.length > 0
        ? [
            ...staffSummaryRows.map((s) => [
              s.staffId,
              s.fullName,
              s.role,
              s.phone1,
              s.salaryType,
              formatCurrency(s.defaultSalary),
              s.status,
              String(s.paymentCount),
              String(s.eventsWorked),
              formatCurrency(s.paidInPeriod),
            ]),
            [
              "TOTAL",
              `${staffSummaryRows.length} Staff`,
              "",
              "",
              "",
              "",
              "",
              String(
                staffSummaryRows.reduce((s, r) => s + r.paymentCount, 0)
              ),
              "",
              formatCurrency(totalStaffPaid),
            ],
          ]
        : [["No staff members registered yet.", "", "", "", "", "", "", "", "", ""]],
    headStyles: goldHead,
    alternateRowStyles: { fillColor: CREAM },
    styles: baseTableStyles,
    columnStyles: {
      5: { halign: "right" },
      7: { halign: "center" },
      8: { halign: "center" },
      9: { halign: "right", fontStyle: "bold" },
    },
    didParseCell: (data) => {
      if (
        staffSummaryRows.length > 0 &&
        data.section === "body" &&
        data.row.index === staffSummaryRows.length
      ) {
        data.cell.styles.fillColor = GOLD_SOFT;
        data.cell.styles.fontStyle = "bold";
        data.cell.styles.textColor = MAROON;
      }
    },
  });

  // 7. Staff Salary & Event Work Assignments
  const staffPaymentsRows = payload.staffPaymentsRows ?? [];
  y = startSection(
    doc,
    getLastTableY(doc, 100) + 10,
    `7. Staff Salary & Event Work Assignments (${staffPaymentsRows.length})`,
    `Detailed staff payments and tagged events inside ${payload.dateRangeLabel}`
  );

  autoTable(doc, {
    startY: y,
    margin: { left: 12, right: 12, bottom: 16 },
    head: [
      [
        "Date",
        "Expense ID",
        "Staff Name",
        "Role",
        "Description",
        "Linked Event / Booking",
        "Method",
        "Amount",
        "Notes",
      ],
    ],
    body:
      staffPaymentsRows.length > 0
        ? [
            ...staffPaymentsRows.map((p) => [
              p.expenseDate,
              p.expenseId,
              `${p.staffName} (${p.staffId})`,
              p.staffRole,
              p.title,
              p.bookingLabel,
              p.paymentMethod,
              formatCurrency(p.amount),
              p.notes,
            ]),
            [
              "TOTAL",
              "",
              `${staffPaymentsRows.length} Staff Payment(s)`,
              "",
              "",
              "",
              "",
              formatCurrency(
                staffPaymentsRows.reduce((s, r) => s + r.amount, 0)
              ),
              "",
            ],
          ]
        : [["No staff salary payments recorded for the selected date range.", "", "", "", "", "", "", "", ""]],
    headStyles: maroonHead,
    alternateRowStyles: { fillColor: CREAM },
    styles: baseTableStyles,
    columnStyles: { 7: { halign: "right", fontStyle: "bold" } },
    didParseCell: (data) => {
      if (
        staffPaymentsRows.length > 0 &&
        data.section === "body" &&
        data.row.index === staffPaymentsRows.length
      ) {
        data.cell.styles.fillColor = GOLD_SOFT;
        data.cell.styles.fontStyle = "bold";
        data.cell.styles.textColor = MAROON;
      }
    },
  });

  // 8. Customer Summary (Selected Period)
  const customerRows = payload.customerSummaryRows ?? [];
  y = startSection(
    doc,
    getLastTableY(doc, 100) + 10,
    `8. Customer Summary (${customerRows.length})`,
    `Customers with bookings or payments inside ${payload.dateRangeLabel}`
  );

  autoTable(doc, {
    startY: y,
    margin: { left: 12, right: 12, bottom: 16 },
    head: [
      [
        "Customer ID",
        "Customer Name",
        "Phone",
        "Bookings",
        "Total Billed",
        "Total Paid",
        "Remaining Balance",
      ],
    ],
    body:
      customerRows.length > 0
        ? [
            ...customerRows.map((c) => [
              c.customerId,
              c.fullName,
              c.phone1,
              String(c.bookingsCount),
              formatCurrency(c.totalBilled),
              formatCurrency(c.totalPaid),
              formatCurrency(c.remainingBalance),
            ]),
            [
              "TOTAL",
              `${customerRows.length} Customer(s)`,
              "",
              String(customerRows.reduce((s, r) => s + r.bookingsCount, 0)),
              formatCurrency(
                customerRows.reduce((s, r) => s + r.totalBilled, 0)
              ),
              formatCurrency(customerRows.reduce((s, r) => s + r.totalPaid, 0)),
              formatCurrency(
                customerRows.reduce((s, r) => s + r.remainingBalance, 0)
              ),
            ],
          ]
        : [["No customer activity in the selected date range.", "", "", "", "", "", ""]],
    headStyles: goldHead,
    alternateRowStyles: { fillColor: CREAM },
    styles: baseTableStyles,
    columnStyles: {
      3: { halign: "center" },
      4: { halign: "right" },
      5: { halign: "right", fontStyle: "bold" },
      6: { halign: "right" },
    },
    didParseCell: (data) => {
      if (
        customerRows.length > 0 &&
        data.section === "body" &&
        data.row.index === customerRows.length
      ) {
        data.cell.styles.fillColor = GOLD_SOFT;
        data.cell.styles.fontStyle = "bold";
        data.cell.styles.textColor = MAROON;
      }
    },
  });

  addPageFooters(doc, payload.dateRangeLabel);
  doc.save(
    `NK-Function-Hall-Report-${new Date().toISOString().slice(0, 10)}.pdf`
  );
}

export interface StaffReportExportPayload {
  title: string;
  dateRangeLabel: string;
  generatedBy: string;
  summary: {
    totalStaff: number;
    activeStaff: number;
    totalPaid: number;
    totalPaymentsCount: number;
    eventsCovered: number;
  };
  staffRows: Array<{
    id: string;
    fullName: string;
    role: string;
    phone1: string;
    salaryType: string;
    defaultSalary: number;
    status: string;
    paidInPeriod: number;
    paymentCount: number;
    eventsWorked: number;
  }>;
  paymentRows: Array<{
    expenseId: string;
    expenseDate: string;
    staffName: string;
    title: string;
    bookingLabel: string;
    paymentMethod: string;
    amount: number;
    notes: string;
  }>;
}

export async function exportStaffReportToPDF(
  payload: StaffReportExportPayload
): Promise<void> {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });
  const logoDataUrl = await loadLogoDataUrl();

  drawBanner(
    doc,
    logoDataUrl,
    "NK Function Hall — Staff & Payment Report",
    `${payload.title}  |  Selected Period: ${payload.dateRangeLabel}  |  Generated by: ${payload.generatedBy}`
  );

  let y = startSection(
    doc,
    37,
    "1. Staff Summary",
    `Payroll & event assignment overview for ${payload.dateRangeLabel}`
  );

  autoTable(doc, {
    startY: y,
    margin: { left: 12, right: 12, bottom: 16 },
    head: [
      [
        "Total Staff",
        "Active Staff",
        "Total Paid (Period)",
        "Payment Entries",
        "Events Worked",
      ],
    ],
    body: [
      [
        String(payload.summary.totalStaff),
        String(payload.summary.activeStaff),
        formatCurrency(payload.summary.totalPaid),
        String(payload.summary.totalPaymentsCount),
        String(payload.summary.eventsCovered),
      ],
    ],
    headStyles: maroonHead,
    styles: { ...baseTableStyles, fontSize: 8.5, halign: "center" },
    bodyStyles: { fillColor: CREAM, fontStyle: "bold" },
  });

  y = startSection(
    doc,
    getLastTableY(doc, 60) + 10,
    `2. Staff Directory & Pay Totals (${payload.staffRows.length})`,
    "Individual worker rates, status, events worked, and total paid"
  );

  autoTable(doc, {
    startY: y,
    margin: { left: 12, right: 12, bottom: 16 },
    head: [
      [
        "Staff ID",
        "Name",
        "Role",
        "Phone",
        "Pay Type",
        "Default Rate",
        "Status",
        "Payments",
        "Events",
        "Total Paid",
      ],
    ],
    body: payload.staffRows.map((row) => [
      row.id,
      row.fullName,
      row.role,
      row.phone1,
      row.salaryType,
      formatCurrency(row.defaultSalary),
      row.status,
      String(row.paymentCount),
      String(row.eventsWorked),
      formatCurrency(row.paidInPeriod),
    ]),
    headStyles: goldHead,
    alternateRowStyles: { fillColor: CREAM },
    styles: baseTableStyles,
    columnStyles: {
      5: { halign: "right" },
      7: { halign: "center" },
      8: { halign: "center" },
      9: { halign: "right", fontStyle: "bold" },
    },
  });

  y = startSection(
    doc,
    getLastTableY(doc, 110) + 10,
    `3. Staff Salary & Event Work Ledger (${payload.paymentRows.length})`,
    `Recorded staff payments and linked events for ${payload.dateRangeLabel}`
  );

  autoTable(doc, {
    startY: y,
    margin: { left: 12, right: 12, bottom: 16 },
    head: [
      [
        "Date",
        "Expense ID",
        "Staff",
        "Description",
        "Event / Booking",
        "Method",
        "Amount",
        "Notes",
      ],
    ],
    body:
      payload.paymentRows.length > 0
        ? payload.paymentRows.map((p) => [
            p.expenseDate,
            p.expenseId,
            p.staffName,
            p.title,
            p.bookingLabel || "-",
            p.paymentMethod,
            formatCurrency(p.amount),
            p.notes || "-",
          ])
        : [["No staff payments recorded for the selected period.", "", "", "", "", "", "", ""]],
    headStyles: maroonHead,
    alternateRowStyles: { fillColor: CREAM },
    styles: baseTableStyles,
    columnStyles: { 6: { halign: "right", fontStyle: "bold" } },
  });

  addPageFooters(doc, payload.dateRangeLabel);
  doc.save(
    `NK-Function-Hall-Staff-Report-${new Date().toISOString().slice(0, 10)}.pdf`
  );
}

export interface ActivityLogExportRow {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  module: string;
  action: string;
  targetId: string;
  details: string;
  dateStr: string;
  timeStr: string;
  timestamp: string;
}

export interface ActivityLogsExportPayload {
  dateRangeLabel: string;
  userFilterLabel: string;
  moduleFilterLabel: string;
  logs: ActivityLogExportRow[];
}

export async function exportActivityLogsToPDF(
  payload: ActivityLogsExportPayload
): Promise<void> {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });
  const logoDataUrl = await loadLogoDataUrl();

  drawBanner(
    doc,
    logoDataUrl,
    "NK Function Hall — System Activity Audit Trail (User-Based)",
    `Period: ${payload.dateRangeLabel}  |  User: ${payload.userFilterLabel}  |  Module: ${payload.moduleFilterLabel}`
  );

  // Group logs by user (actorId / actorName)
  const groupedByUser = new Map<
    string,
    {
      actorName: string;
      actorRole: string;
      entries: ActivityLogExportRow[];
    }
  >();

  for (const log of payload.logs) {
    const key = log.actorId || log.actorName;
    const existing = groupedByUser.get(key);
    if (existing) {
      existing.entries.push(log);
    } else {
      groupedByUser.set(key, {
        actorName: log.actorName,
        actorRole: log.actorRole,
        entries: [log],
      });
    }
  }

  const userGroups = Array.from(groupedByUser.values()).sort(
    (a, b) => b.entries.length - a.entries.length
  );

  // 1. Audit Trail Summary
  let y = startSection(
    doc,
    37,
    "1. Audit Trail Summary",
    `Overview of recorded system actions for ${payload.dateRangeLabel}`
  );

  const uniqueModules = new Set(payload.logs.map((l) => l.module)).size;

  autoTable(doc, {
    startY: y,
    margin: { left: 12, right: 12, bottom: 16 },
    head: [
      [
        "Total Activities",
        "Active Users",
        "Modules Touched",
        "User Filter",
        "Module Filter",
        "Selected Period",
      ],
    ],
    body: [
      [
        String(payload.logs.length),
        String(userGroups.length),
        String(uniqueModules),
        payload.userFilterLabel,
        payload.moduleFilterLabel,
        payload.dateRangeLabel,
      ],
    ],
    headStyles: maroonHead,
    styles: { ...baseTableStyles, fontSize: 8.5, halign: "center" },
    bodyStyles: { fillColor: CREAM, fontStyle: "bold" },
  });

  // 2. User-Based Activity Summary
  y = startSection(
    doc,
    getLastTableY(doc, 60) + 10,
    `2. User-Based Activity Summary (${userGroups.length})`,
    "Breakdown of total actions, modules accessed, and first/latest activity per user"
  );

  autoTable(doc, {
    startY: y,
    margin: { left: 12, right: 12, bottom: 16 },
    head: [
      [
        "User Name",
        "Role",
        "Total Actions",
        "Modules Accessed",
        "Latest Activity (Date & Time)",
        "First Activity (Date & Time)",
      ],
    ],
    body:
      userGroups.length > 0
        ? userGroups.map((g) => {
            const mods = Array.from(new Set(g.entries.map((e) => e.module))).join(
              ", "
            );
            const latest = g.entries[0];
            const earliest = g.entries[g.entries.length - 1];
            return [
              g.actorName,
              g.actorRole,
              String(g.entries.length),
              mods,
              latest ? `${latest.dateStr} ${latest.timeStr}` : "-",
              earliest ? `${earliest.dateStr} ${earliest.timeStr}` : "-",
            ];
          })
        : [["No user activity found for the selected filters.", "", "", "", "", ""]],
    headStyles: goldHead,
    alternateRowStyles: { fillColor: CREAM },
    styles: baseTableStyles,
    columnStyles: {
      2: { halign: "center", fontStyle: "bold" },
    },
  });

  // 3. Detailed Activity Logs per User
  userGroups.forEach((group, idx) => {
    y = startSection(
      doc,
      getLastTableY(doc, 100) + 10,
      `3.${idx + 1} ${group.actorName} (${group.actorRole}) — ${group.entries.length} Action${group.entries.length === 1 ? "" : "s"}`,
      "Exact date, time, module, action type, target reference, and full activity details"
    );

    autoTable(doc, {
      startY: y,
      margin: { left: 12, right: 12, bottom: 16 },
      head: [
        ["Date", "Time", "Module", "Action", "Target ID", "Activity Details"],
      ],
      body: group.entries.map((e) => [
        e.dateStr,
        e.timeStr,
        e.module,
        e.action,
        e.targetId || "-",
        e.details,
      ]),
      headStyles: idx % 2 === 0 ? maroonHead : goldHead,
      alternateRowStyles: { fillColor: CREAM },
      styles: baseTableStyles,
      columnStyles: {
        0: { cellWidth: 26 },
        1: { cellWidth: 22 },
        2: { cellWidth: 24 },
        3: { cellWidth: 36 },
        4: { cellWidth: 28 },
      },
    });
  });

  addPageFooters(doc, payload.dateRangeLabel);
  doc.save(
    `NK-Function-Hall-Activity-Logs-${new Date().toISOString().slice(0, 10)}.pdf`
  );
}
