import { redirect } from "next/navigation";
import { FinanceView } from "@/components/finance/finance-view";
import { getFirstAllowedHref } from "@/config/navigation";
import { getSessionUser, hasPageAccess } from "@/lib/auth";
import { getCollections, stripMongoId } from "@/lib/db";

export default async function FinancePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPageAccess(user, "payments")) {
    redirect(getFirstAllowedHref(user.allowedPages));
  }

  const cols = await getCollections();
  const [rawPayments, rawBookings, rawExpenses, rawStaffs] = await Promise.all([
    cols.payments.find({}).sort({ paymentDate: -1 }).toArray(),
    cols.bookings.find({}).toArray(),
    cols.expenses.find({}).sort({ expenseDate: -1, createdAt: -1 }).toArray(),
    cols.staffs.find({}).sort({ fullName: 1 }).toArray(),
  ]);

  const bookings = rawBookings.map(stripMongoId);
  const bookingMap = new Map(bookings.map((b) => [b.id, b]));
  const initialPayments = rawPayments.map((raw) => {
    const p = stripMongoId(raw);
    const b = bookingMap.get(p.bookingId);
    return {
      ...p,
      bookingDate: b?.bookingDate || "",
      eventDate: b?.eventDate || "",
      paymentStatus: b?.paymentStatus || ("Unpaid" as const),
      totalPaidForBooking: b?.totalPaid ?? p.paymentAmount,
      remainingBalance: b?.remainingBalance ?? 0,
    };
  });

  const initialBookings = bookings.filter(
    (b) => b.bookingStatus !== "Cancelled"
  );
  const initialExpenses = rawExpenses.map(stripMongoId);
  const initialStaffs = rawStaffs.map(stripMongoId);

  return (
    <FinanceView
      userRole={user.role}
      initialPayments={initialPayments}
      initialBookings={initialBookings}
      initialExpenses={initialExpenses}
      initialStaffs={initialStaffs}
    />
  );
}
