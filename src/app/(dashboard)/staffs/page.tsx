import { redirect } from "next/navigation";
import { StaffsView } from "@/components/staffs/staffs-view";
import { getFirstAllowedHref } from "@/config/navigation";
import { getSessionUser, hasPageAccess } from "@/lib/auth";

export default async function StaffsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPageAccess(user, "staffs")) {
    redirect(getFirstAllowedHref(user.allowedPages));
  }

  return <StaffsView userName={user.name} />;
}
