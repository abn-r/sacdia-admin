"use client";

import { useCallback, useId } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { QUEUE_SORTS, isQueueSort, type QueueSort } from "@/lib/review-queues/timing";

/** Queue order kept in `?sort=` (default: longest waiting first). */
export function useQueueSort(param = "sort"): [QueueSort, (next: QueueSort) => void] {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const raw = searchParams?.get(param);
  const sort: QueueSort = isQueueSort(raw) ? raw : "old";

  const setSort = useCallback(
    (next: QueueSort) => {
      const params = new URLSearchParams(searchParams?.toString() ?? "");
      if (next === "old") params.delete(param);
      else params.set(param, next);
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [param, pathname, router, searchParams],
  );

  return [sort, setSort];
}

/** "Más antiguas primero / Atrasadas primero / Más recientes primero". */
export function QueueSortSelect({
  value,
  onChange,
  withDeadline = true,
}: {
  value: QueueSort;
  onChange: (next: QueueSort) => void;
  /** Hide "Atrasadas primero" in queues without a deadline. */
  withDeadline?: boolean;
}) {
  const t = useTranslations("queues.kit.sort");
  const id = useId();
  const options = withDeadline ? QUEUE_SORTS : QUEUE_SORTS.filter((sort) => sort !== "due");

  return (
    <div className="flex w-full flex-col gap-1.5 sm:w-[200px]">
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {t("label")}
      </Label>
      <NativeSelect
        id={id}
        className="w-full"
        value={value}
        onChange={(event) => {
          const next = event.target.value;
          if (isQueueSort(next)) onChange(next);
        }}
      >
        {options.map((sort) => (
          <option key={sort} value={sort}>
            {t(sort)}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}
