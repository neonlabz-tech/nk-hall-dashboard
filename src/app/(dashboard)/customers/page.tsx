import { redirect } from "next/navigation";
import { CustomersView } from "@/components/customers/customers-view";
import { getFirstAllowedHref } from "@/config/navigation";
import { getSessionUser, hasPageAccess } from "@/lib/auth";

export default async function CustomersPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPageAccess(user, "customers")) {
    redirect(getFirstAllowedHref(user.allowedPages));
  }
  return <CustomersView />;
}
