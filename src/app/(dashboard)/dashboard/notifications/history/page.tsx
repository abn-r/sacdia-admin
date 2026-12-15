import { redirect } from "next/navigation";

/** The sent history is the «Envíos» tab of /dashboard/notifications. */
export default function LegacyNotificationsHistoryRedirectPage() {
  redirect("/dashboard/notifications");
}
