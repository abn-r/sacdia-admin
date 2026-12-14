import { redirect } from "next/navigation";

/** Old supervision URL: the monthly board took its place. */
export default function LegacySupervisionRedirect() {
  redirect("/dashboard/reports");
}
