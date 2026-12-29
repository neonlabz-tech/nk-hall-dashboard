import { redirect } from "next/navigation";
import { BookingsView } from "@/components/bookings/bookings-view";
import { getFirstAllowedHref } from "@/config/navigation";
import { getSessionUser, hasPageAccess } from "@/lib/auth";

export default async function BookingsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPageAccess(user, "bookings")) {
    redirect(getFirstAllowedHref(user.allowedPages));
  }
  return <BookingsView userRole={user.role} />;
}
