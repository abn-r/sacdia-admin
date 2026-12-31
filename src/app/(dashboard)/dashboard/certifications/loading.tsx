import { ListPageSkeleton } from "@/components/shared/list-page-skeleton";

export default function Loading() {
  return <ListPageSkeleton rows={3} filters={0} />;
}
