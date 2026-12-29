import { redirect } from "next/navigation";
import { PaymentsView } from "@/components/payments/payments-view";
import { getFirstAllowedHref } from "@/config/navigation";
import { getSessionUser, hasPageAccess } from "@/lib/auth";
import { readDb } from "@/lib/db";

export default async function PaymentsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPageAccess(user, "payments")) {
    redirect(getFirstAllowedHref(user.allowedPages));
  }

  const db = await readDb();
  const bookingMap = new Map(db.bookings.map((b) => [b.id, b]));
  const initialPayments = db.payments
    .map((p) => {
      const b = bookingMap.get(p.bookingId);
      return {
        ...p,
        bookingDate: b?.bookingDate || "",
        eventDate: b?.eventDate || "",
        paymentStatus: b?.paymentStatus || ("Unpaid" as const),
        totalPaidForBooking: b?.totalPaid ?? p.paymentAmount,
        remainingBalance: b?.remainingBalance ?? 0,
      };
    })
    .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));

  const initialBookings = db.bookings.filter(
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
