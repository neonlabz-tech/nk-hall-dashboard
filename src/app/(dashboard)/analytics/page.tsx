import { redirect } from "next/navigation";
import { AnalyticsView } from "@/components/analytics/analytics-view";
import { getFirstAllowedHref } from "@/config/navigation";
import { buildAnalyticsData } from "@/lib/analytics-service";
import { getSessionUser, hasPageAccess } from "@/lib/auth";

export default async function AnalyticsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPageAccess(user, "analytics")) {
    redirect(getFirstAllowedHref(user.allowedPages));
  }

  const initialData = await buildAnalyticsData(user.role, "this_year");
  return <AnalyticsView user={user} initialData={initialData} />;
}
