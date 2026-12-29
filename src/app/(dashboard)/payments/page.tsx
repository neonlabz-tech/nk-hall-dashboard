import { redirect } from "next/navigation";
import { PaymentsView } from "@/components/payments/payments-view";
import { getFirstAllowedHref } from "@/config/navigation";
import { getSessionUser, hasPageAccess } from "@/lib/auth";
import { getCollections, stripMongoId } from "@/lib/db";

export default async function PaymentsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPageAccess(user, "payments")) {
    redirect(getFirstAllowedHref(user.allowedPages));
  }

  const cols = await getCollections();
  const [rawPayments, rawBookings] = await Promise.all([
    cols.payments.find({}).sort({ paymentDate: -1 }).toArray(),
    cols.bookings.find({}).toArray(),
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

  return (
    <PaymentsView
      userRole={user.role}
      initialPayments={initialPayments}
      initialBookings={initialBookings}
    />
  );
}
