"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Image as ImageIcon, Lock, Pencil, Trash2 } from "lucide-react";
import { InventoryConditionChip } from "@/components/inventory/inventory-condition-mark";
import { AmountStepper, parseAmount, useInventoryErrorMessage } from "@/components/inventory/inventory-quick-edit";
import { DATE_TIME, formatMaterialsMoney, LONG_DATE } from "@/components/materials/format";
import { QuietNote } from "@/components/materials/quiet-note";
import { ErrorState } from "@/components/shared/error-state";
import { Segmented } from "@/components/shared/segmented";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  getInventoryHistory,
  INVENTORY_CONDITIONS,
  updateInventoryItem,
  type InventoryCondition,
  type InventoryHistoryEntry,
  type InventoryOverviewItem,
} from "@/lib/api/inventory";
import { errorStateFromError, type ErrorStateFromError } from "@/lib/api/error-state";
import { itemValue } from "@/lib/inventory/overview";
import { SACDIA_DISPLAY_TIMEZONE } from "@/lib/format-locale";

const MONEY = (pesos: number) => formatMaterialsMoney(Math.round(pesos * 100));

export interface InventoryItemSheetProps {
  item: InventoryOverviewItem | null;
  clubName: string;
  sectionName: string;
  canUpdate: boolean;
  canDelete: boolean;
  /** Names of the categories the club uses (history shows names, not ids). */
  categoryNames: ReadonlyMap<number, string>;
  editHref: string | null;
  /** Bring the history into view when the sheet opens («Ver historial»). */
  focusHistory?: boolean;
  onOpenChange: (open: boolean) => void;
  onDelete: () => void;
}

/** Item sheet: photos, quick change, data and history, stacked as in the mockup. */
export function InventoryItemSheet({
  item,
  clubName,
  sectionName,
  canUpdate,
  canDelete,
  categoryNames,
  editHref,
  focusHistory = false,
  onOpenChange,
  onDelete,
}: InventoryItemSheetProps) {
  const t = useTranslations("inventory.item");

  return (
    <Sheet open={item !== null} onOpenChange={onOpenChange}>
      <SheetContent className="data-[side=right]:w-full gap-0 data-[side=right]:sm:max-w-lg">
        {item ? (
          <>
            <SheetHeader className="gap-1 border-b pr-14">
              <p className="text-xs text-muted-foreground">{t("context", { club: clubName, section: sectionName })}</p>
              <div className="flex items-start justify-between gap-3">
                <SheetTitle className="text-lg font-semibold tracking-tight">{item.name}</SheetTitle>
                <InventoryConditionChip condition={item.condition} />
              </div>
              <SheetDescription>{item.category?.name ?? t("noCategory")}</SheetDescription>
            </SheetHeader>

            <div className="flex-1 space-y-6 overflow-y-auto p-6">
              <Photos item={item} />
              {canUpdate ? <QuickChange key={`${item.inventory_id}-${item.amount}-${item.condition}`} item={item} /> : null}
              <DataRows item={item} showAmount={!canUpdate} />
              <History
                key={`${item.inventory_id}-${item.updated_at ?? ""}-${item.amount}-${item.condition}`}
                item={item}
                categoryNames={categoryNames}
                focus={focusHistory}
              />
            </div>

            <SheetFooter className="border-t">
              {canUpdate ? (
                <div className="flex w-full flex-col gap-2">
                  <div className="flex w-full items-center gap-2">
                    {canDelete ? (
                      <Button type="button" variant="ghost" onClick={onDelete}>
                        <Trash2 data-icon="inline-start" aria-hidden="true" />
                        {t("delete")}
                      </Button>
                    ) : null}
                    {editHref ? (
                      <Button asChild variant="secondary" className="ml-auto">
                        <Link href={editHref} scroll={false} onClick={() => onOpenChange(false)}>
                          <Pencil data-icon="inline-start" aria-hidden="true" />
                          {t("edit")}
                        </Link>
                      </Button>
                    ) : null}
                  </div>
                  {!canDelete ? <QuietNote icon={Lock}>{t("deleteWhy")}</QuietNote> : null}
                </div>
              ) : (
                <QuietNote icon={Lock} className="w-full">
                  {t("readOnly")}
                </QuietNote>
              )}
            </SheetFooter>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function Photos({ item }: { item: InventoryOverviewItem }) {
  const t = useTranslations("inventory.item");
  const photos = (item.evidences ?? []).filter((e) => typeof e.url === "string" && e.url).slice(0, 3);
  if (photos.length === 0) {
    return (
      <p className="flex items-start gap-2 rounded-lg bg-muted px-3 py-2.5 text-sm text-muted-foreground">
        <ImageIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>{t("noPhotos")}</span>
      </p>
    );
  }
  return (
    <section aria-label={t("photos")} className="grid grid-cols-3 gap-2">
      {photos.map((photo, index) => (
        <a
          key={photo.evidence_id}
          href={photo.url}
          target="_blank"
          rel="noreferrer"
          className="block overflow-hidden rounded-lg bg-muted outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- signed R2 URL, not a static asset */}
          <img
            src={photo.url}
            alt={t("photo", { index: index + 1, total: photos.length, name: item.name })}
            className="aspect-[4/3] w-full object-cover"
            loading="lazy"
          />
        </a>
      ))}
    </section>
  );
}

/** «Cambio rápido»: quantity and condition, saved together; «Deshacer» brings back what the item has. */
function QuickChange({ item }: { item: InventoryOverviewItem }) {
  const t = useTranslations("inventory.item.quick");
  const tc = useTranslations("inventory.condition");
  const router = useRouter();
  const errorMessage = useInventoryErrorMessage();
  const inputId = useId();
  const conditionLabelId = useId();
  const [amount, setAmount] = useState(String(item.amount));
  const [condition, setCondition] = useState<InventoryCondition>(item.condition);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const parsed = parseAmount(amount);
  const amountChanged = parsed !== null && parsed !== item.amount;
  const conditionChanged = condition !== item.condition;
  const changed = amountChanged || conditionChanged || parsed === null;

  function undo() {
    setAmount(String(item.amount));
    setCondition(item.condition);
    setError(null);
    document.getElementById(inputId)?.focus();
  }

  async function save() {
    if (parsed === null) {
      document.getElementById(inputId)?.focus();
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await updateInventoryItem(item.inventory_id, {
        ...(amountChanged ? { amount: parsed } : {}),
        ...(conditionChanged ? { condition } : {}),
      });
      toast.success(t("saved", { name: item.name, amount: parsed, condition: tc(condition) }));
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const diff = [
    amountChanged ? t("diffAmount", { from: item.amount, to: parsed }) : null,
    conditionChanged ? `${tc(item.condition)} → ${tc(condition)}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <section className="space-y-2" aria-labelledby={`${inputId}-h`}>
      <h3 id={`${inputId}-h`} className="text-sm font-semibold tracking-tight text-foreground">
        {t("heading")}
      </h3>
      <div className="space-y-3 rounded-lg border p-3">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-muted-foreground">{t("amount")}</span>
          <AmountStepper
            inputId={inputId}
            value={amount}
            invalid={parsed === null}
            onChange={setAmount}
            onStep={(delta) => setAmount(String(Math.max(0, (parsed ?? item.amount) + delta)))}
            label={t("amount")}
            decreaseLabel={t("decrease")}
            increaseLabel={t("increase")}
          />
        </div>
        <div className="flex items-center justify-between gap-3">
          <span id={conditionLabelId} className="text-sm text-muted-foreground">
            {t("condition")}
          </span>
          <Segmented<InventoryCondition>
            labelledBy={conditionLabelId}
            value={condition}
            onChange={setCondition}
            size="sm"
            options={INVENTORY_CONDITIONS.map((c) => ({ value: c, label: tc(c) }))}
          />
        </div>
        {changed ? (
          <div className="flex flex-wrap items-center gap-2 border-t pt-3">
            <span className="text-xs text-muted-foreground tabular-nums">{diff}</span>
            <Button type="button" variant="ghost" size="sm" className="ml-auto" disabled={saving} onClick={undo}>
              {t("undo")}
            </Button>
            <Button type="button" size="sm" disabled={saving || parsed === null} onClick={save}>
              {t("save")}
            </Button>
          </div>
        ) : null}
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
      </div>
    </section>
  );
}

function DataRows({ item, showAmount }: { item: InventoryOverviewItem; showAmount: boolean }) {
  const t = useTranslations("inventory.item.data");
  const format = useFormatter();
  const dim = (text: string) => <span className="text-muted-foreground">{text}</span>;
  const total = itemValue(item);
  const value =
    total === null
      ? dim(t("noValue"))
      : item.amount > 1
        ? t("valueDetail", { total: MONEY(total), unit: MONEY(Number(item.estimated_value)) })
        : MONEY(total);
  const rows: Array<[string, ReactNode]> = [
    ...(showAmount ? ([[t("amount"), <span key="a" className="tabular-nums">{item.amount}</span>]] as Array<[string, ReactNode]>) : []),
    [t("value"), <span key="v" className="tabular-nums">{value}</span>],
    [t("location"), item.location ?? dim("—")],
    [t("assigned"), item.assigned_to ?? dim("—")],
    [t("serial"), item.serial_number ? <span className="tabular-nums">{item.serial_number}</span> : dim("—")],
    [
      t("purchased"),
      item.purchase_date
        ? format.dateTime(new Date(`${item.purchase_date}T12:00:00Z`), { ...LONG_DATE, timeZone: "UTC" })
        : dim("—"),
    ],
    [t("description"), item.description ?? dim("—")],
    [t("notes"), item.notes ?? dim("—")],
  ];
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold tracking-tight text-foreground">{t("heading")}</h3>
      <dl className="divide-y rounded-lg border text-sm">
        {rows.map(([label, content]) => (
          <div key={label} className="flex min-h-11 items-start justify-between gap-4 px-3 py-2.5">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-right font-medium whitespace-normal text-foreground">{content}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

type HistoryRow =
  | { kind: "created"; key: string; by: string | null; at: string }
  | { kind: "deleted"; key: string; by: string | null; at: string }
  | { kind: "change"; key: string; field: string; from: string | null; to: string | null; by: string | null; at: string };

/** One row per change; the rows a creation writes (name, amount) read as «Registró el artículo». */
export function historyRows(entries: readonly InventoryHistoryEntry[]): HistoryRow[] {
  const rows: HistoryRow[] = [];
  const seenCreate = new Set<string>();
  for (const entry of entries) {
    const by = entry.performed_by
      ? [entry.performed_by.name, entry.performed_by.paternal_last_name].filter(Boolean).join(" ") || null
      : null;
    if (entry.action === "CREATE") {
      const key = `create-${entry.created_at}`;
      if (seenCreate.has(key)) continue;
      seenCreate.add(key);
      rows.push({ kind: "created", key, by, at: entry.created_at });
    } else if (entry.action === "DELETE" || (entry.field_changed === "active" && entry.new_value === "false")) {
      rows.push({ kind: "deleted", key: `del-${entry.history_id}`, by, at: entry.created_at });
    } else {
      rows.push({
        kind: "change",
        key: String(entry.history_id),
        field: entry.field_changed ?? "",
        from: entry.old_value,
        to: entry.new_value,
        by,
        at: entry.created_at,
      });
    }
  }
  return rows;
}

const FIELD_KEYS = new Set([
  "name",
  "description",
  "inventory_category_id",
  "amount",
  "condition",
  "serial_number",
  "purchase_date",
  "estimated_value",
  "location",
  "assigned_to",
  "notes",
  "active",
]);

function History({
  item,
  categoryNames,
  focus,
}: {
  item: InventoryOverviewItem;
  categoryNames: ReadonlyMap<number, string>;
  focus: boolean;
}) {
  const t = useTranslations("inventory.item");
  const tc = useTranslations("inventory.condition");
  const format = useFormatter();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [entries, setEntries] = useState<InventoryHistoryEntry[] | null>(null);
  const [failure, setFailure] = useState<ErrorStateFromError | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    getInventoryHistory(item.inventory_id)
      .then((data) => {
        if (!active) return;
        setEntries(data);
        setFailure(null);
      })
      .catch((err: unknown) => {
        if (active) setFailure(errorStateFromError(err));
      });
    return () => {
      active = false;
    };
  }, [item.inventory_id, attempt]);

  useEffect(() => {
    if (!focus) return;
    const heading = headingRef.current;
    if (!heading) return;
    heading.scrollIntoView?.({ block: "start" });
    heading.focus({ preventScroll: true });
  }, [focus]);

  const fieldLabel = (field: string) =>
    FIELD_KEYS.has(field) ? t(`fields.${field}` as "fields.name") : field;
  const formatValue = (field: string, value: string | null): string => {
    if (value === null || value === "") return "—";
    if (field === "condition" && (INVENTORY_CONDITIONS as readonly string[]).includes(value)) {
      return tc(value as InventoryCondition);
    }
    if (field === "inventory_category_id") return categoryNames.get(Number(value)) ?? value;
    if (field === "estimated_value") return Number.isFinite(Number(value)) ? MONEY(Number(value)) : value;
    if (field === "purchase_date" && /^\d{4}-\d{2}-\d{2}/.test(value)) {
      return format.dateTime(new Date(`${value.slice(0, 10)}T12:00:00Z`), { ...LONG_DATE, timeZone: "UTC" });
    }
    if (field === "active") return value === "true" ? t("history.yes") : t("history.no");
    return value;
  };
  const byAt = (by: string | null, at: string) =>
    t("history.byAt", {
      by: by ?? t("history.system"),
      at: format.dateTime(new Date(at), { ...DATE_TIME, timeZone: SACDIA_DISPLAY_TIMEZONE }),
    });

  const rows = entries ? historyRows(entries) : [];

  return (
    <section className="space-y-2" aria-busy={entries === null && !failure}>
      <h3
        ref={headingRef}
        tabIndex={-1}
        className="flex items-baseline gap-2 text-sm font-semibold tracking-tight text-foreground outline-none"
      >
        <span>{t("history.heading")}</span>
        {entries ? <span className="font-normal text-muted-foreground tabular-nums">{rows.length}</span> : null}
      </h3>
      {failure ? (
        <ErrorState
          variant="inline"
          kind={failure.kind}
          {...(failure.detail ? { detail: failure.detail } : {})}
          title={t("history.error")}
          onRetry={() => {
            setFailure(null);
            setAttempt((n) => n + 1);
          }}
        />
      ) : entries === null ? (
        <div className="space-y-2" role="status">
          <span className="sr-only">{t("history.loading")}</span>
          {[70, 54, 62].map((w) => (
            <div key={w} className="space-y-1.5 py-1">
              <span className="block h-3 rounded-full bg-muted" style={{ width: `${w}%` }} />
              <span className="block h-2.5 w-1/3 rounded-full bg-muted" />
            </div>
          ))}
        </div>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("history.empty")}</p>
      ) : (
        <ul className="divide-y rounded-lg border text-sm">
          {rows.map((row) => (
            <li key={row.key} className="flex flex-col gap-0.5 px-3 py-2.5">
              {row.kind === "change" ? (
                <span>
                  <b className="font-medium text-foreground">{fieldLabel(row.field)}:</b>{" "}
                  <span className="text-muted-foreground">
                    <s>{formatValue(row.field, row.from)}</s> → {formatValue(row.field, row.to)}
                  </span>
                </span>
              ) : (
                <b className="font-medium text-foreground">
                  {row.kind === "created" ? t("history.created") : t("history.deleted")}
                </b>
              )}
              <small className="text-xs text-muted-foreground">{byAt(row.by, row.at)}</small>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
