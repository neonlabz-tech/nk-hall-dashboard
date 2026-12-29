import { redirect } from "next/navigation";
import { OverviewView } from "@/components/overview/overview-view";
import { getFirstAllowedHref } from "@/config/navigation";
import { getSessionUser, hasPageAccess } from "@/lib/auth";

export default async function OverviewPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPageAccess(user, "overview")) {
    const fallback = getFirstAllowedHref(user.allowedPages);
    if (fallback !== "/") redirect(fallback);
  }
  return <OverviewView />;
}
