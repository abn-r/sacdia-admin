import { HomeLoading } from "@/components/dashboard/home-loading";
import { getCurrentUser } from "@/lib/auth/session";
import { homeLayoutKind } from "@/lib/dashboard/operations-home";

/** Skeleton of Inicio in the role's layout order (the session read is memoized per request). */
export default async function DashboardLoading() {
  const user = await getCurrentUser();
  return <HomeLoading kind={homeLayoutKind(user)} />;
}
