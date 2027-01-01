import { redirect } from "next/navigation";
import { SettingsView } from "@/components/settings/settings-view";
import { getFirstAllowedHref } from "@/config/navigation";
import { getSessionUser, hasPageAccess } from "@/lib/auth";

export default async function SettingsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPageAccess(user, "settings")) {
    redirect(getFirstAllowedHref(user.allowedPages));
  }
  return <SettingsView currentUserId={user.id} />;
}
