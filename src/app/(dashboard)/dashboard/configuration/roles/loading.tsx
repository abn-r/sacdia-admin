import { Skeleton } from "@/components/ui/skeleton";

export default function RolesLoading() {
  return (
    <div className="space-y-4" aria-busy="true">
      <div className="space-y-2">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-4 w-80" />
      </div>
      <Skeleton className="h-9 w-full max-w-md" />
      <div className="grid gap-4 min-[900px]:grid-cols-[280px_1fr]">
        <Skeleton className="hidden h-96 min-[900px]:block" />
        <Skeleton className="h-96" />
      </div>
    </div>
  );
}
