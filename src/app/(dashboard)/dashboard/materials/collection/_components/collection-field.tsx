"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { toast } from "sonner";
import { AlertTriangle, Landmark, Truck } from "lucide-react";
import { formatClabe, formatMaterialsMoney, LONG_DATE } from "@/components/materials/format";
import { QuietNote } from "@/components/materials/quiet-note";
import { useMaterialsErrorMessage } from "@/components/materials/use-materials-error";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { InlineNotice } from "@/components/shared/inline-notice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { patchCollectionConfig } from "@/lib/api/materials";
import {
  centavosToPesos,
  pesosToCentavos,
  validateDelivery,
  validateOverride,
  type OverrideErrors,
} from "@/lib/materials/collection-state";
import type { MaterialCollectionItem } from "@/lib/types/materials";

/** «Órdenes de pago › Instrucciones de pago»: where the Field account is edited. */
export const PAYMENT_INSTRUCTIONS_HREF = "/dashboard/payment-orders";

type Row = { label: string; value: ReactNode };

function Rows({ rows, label }: { rows: Row[]; label?: string }) {
  return (
    <dl aria-label={label} className="divide-y rounded-lg border text-sm">
      {rows.map((row) => (
        <div key={row.label} className="flex items-start justify-between gap-4 px-3 py-2.5">
          <dt className="text-muted-foreground">{row.label}</dt>
          <dd className="text-right font-medium text-foreground">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function SectionCard({
  icon: Icon,
  title,
  children,
}: {
  icon: typeof Landmark;
  title: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="space-y-4 rounded-xl bg-card p-5 shadow-card">
      <h2 id={id} className="flex items-center gap-2 text-base font-semibold tracking-tight text-foreground">
        <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
        {title}
      </h2>
      {children}
    </section>
  );
}

export function CollectionField({ item }: { item: MaterialCollectionItem }) {
  return (
    <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
      <AccountSection item={item} />
      <DeliverySection item={item} />
    </div>
  );
}

// ─── Cuenta de cobro ─────────────────────────────────────────────────────────

function AccountSection({ item }: { item: MaterialCollectionItem }) {
  const t = useTranslations("materials.collection");
  const router = useRouter();
  const errors = useMaterialsErrorMessage();
  const canConfigure = item.viewer.can_configure;
  const inReview = item.orders_in_review ?? 0;
  const fieldId = item.local_field.local_field_id;
  const fieldName = item.local_field.name;
  const switchRef = useRef<HTMLButtonElement>(null);
  const [form, setForm] = useState<"enable" | "edit" | null>(null);
  const [confirmOff, setConfirmOff] = useState(false);

  const fieldAccount = item.field_account;
  const paymentLink = (chunks: ReactNode) => (
    <Link href={PAYMENT_INSTRUCTIONS_HREF} className="font-medium text-primary underline-offset-4 hover:underline">
      {chunks}
    </Link>
  );

  const fieldRows: Row[] = fieldAccount
    ? [
        { label: t("account.bank"), value: fieldAccount.bank_name || "—" },
        { label: t("account.holder"), value: fieldAccount.account_holder || "—" },
        {
          label: t("account.clabe"),
          value: (
            <span className="tabular-nums">
              {canConfigure && fieldAccount.clabe ? formatClabe(fieldAccount.clabe) : fieldAccount.clabe_masked || "—"}
            </span>
          ),
        },
      ]
    : [
        {
          label: t("account.account"),
          value: (
            <Badge variant="soft-warning">
              <AlertTriangle data-icon="inline-start" aria-hidden="true" />
              {t("account.unregistered")}
            </Badge>
          ),
        },
      ];

  // Configurers read the full CLABE of the materials account; everyone else reads the masked one.
  const own = canConfigure ? item.materials_account : item.account?.source === "materials" ? item.account : null;
  const ownClabe = own
    ? canConfigure
      ? formatClabe((own as { clabe?: string | null }).clabe ?? "")
      : ((own as { clabe?: string | null }).clabe ?? "")
    : "";
  const materialsRows: Row[] = own
    ? [
        { label: t("account.bank"), value: own.bank_name || "—" },
        { label: t("account.holder"), value: own.account_holder || "—" },
        { label: t("account.clabe"), value: <span className="tabular-nums">{ownClabe || "—"}</span> },
      ]
    : [];

  const switchChecked = item.use_own_account || form === "enable";

  return (
    <SectionCard icon={Landmark} title={t("account.heading")}>
      <div className="space-y-2">
        <h3 className="text-sm font-semibold tracking-tight text-foreground">
          {t("account.field")}
          {item.use_own_account ? (
            <span className="font-normal text-muted-foreground"> {t("account.notUsed")}</span>
          ) : null}
        </h3>
        <Rows rows={fieldRows} label={t("account.field")} />
        {fieldAccount && !fieldAccount.usable ? (
          <p className="flex items-start gap-2 text-sm text-warning-foreground dark:text-warning">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            {t("account.unusable")}
          </p>
        ) : null}
        <p className="text-sm text-muted-foreground">
          {canConfigure ? t.rich("account.sharedEdit", { link: paymentLink }) : t("account.sharedRead")}
        </p>
      </div>

      {canConfigure ? (
        <div className="flex items-start justify-between gap-4 rounded-lg bg-muted/50 p-3">
          <div className="space-y-0.5">
            <Label htmlFor={`own-${fieldId}`}>{t("account.switch")}</Label>
            <p className="text-sm text-muted-foreground">{t("account.switchHint")}</p>
          </div>
          <Switch
            ref={switchRef}
            id={`own-${fieldId}`}
            checked={switchChecked}
            onCheckedChange={(next) => {
              if (next) setForm("enable");
              else if (form === "enable") setForm(null);
              else setConfirmOff(true);
            }}
          />
        </div>
      ) : null}

      {form ? (
        <OverrideForm
          item={item}
          onDone={() => {
            setForm(null);
            switchRef.current?.focus();
          }}
        />
      ) : item.use_own_account && own ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold tracking-tight text-foreground">{t("account.materials")}</h3>
            {canConfigure ? (
              <Button type="button" variant="outline" size="sm" onClick={() => setForm("edit")}>
                {t("account.edit")}
              </Button>
            ) : null}
          </div>
          <Rows rows={materialsRows} label={t("account.materials")} />
        </div>
      ) : null}

      {item.account_status === "ready" && item.account ? (
        <QuietNote>
          {t("account.uses", { source: item.account.source })}
          {inReview > 0 ? ` ${t("account.usesWaiting", { count: inReview })}` : null}
        </QuietNote>
      ) : (
        <InlineNotice>
          {canConfigure
            ? t.rich(inReview > 0 ? "account.missingEditWaiting" : "account.missingEdit", {
                link: paymentLink,
                count: inReview,
              })
            : inReview > 0
              ? t("account.missingReadWaiting", { count: inReview })
              : t("account.missingRead")}
        </InlineNotice>
      )}

      {canConfigure ? (
        <ConfirmDialog
          open={confirmOff}
          onOpenChange={(open) => {
            setConfirmOff(open);
            if (!open) switchRef.current?.focus();
          }}
          title={t("off.title")}
          description={
            fieldAccount?.usable
              ? t("off.text", { field: fieldName })
              : t("off.textMissing", { field: fieldName })
          }
          confirmLabel={t("off.confirm")}
          onConfirm={async () => {
            try {
              await patchCollectionConfig(fieldId, {
                use_own_account: false,
                bank_name: null,
                account_holder: null,
                bank_account_clabe: null,
              });
            } catch (error) {
              throw new Error(errors.fromError(error, "collection").message);
            }
            toast.success(t("off.done", { field: fieldName }));
            router.refresh();
          }}
        />
      ) : null}
    </SectionCard>
  );
}

function OverrideForm({ item, onDone }: { item: MaterialCollectionItem; onDone: () => void }) {
  const t = useTranslations("materials.collection.form");
  const router = useRouter();
  const errors = useMaterialsErrorMessage();
  const id = useId();
  const current = item.materials_account;
  const [bank, setBank] = useState(current?.bank_name ?? "");
  const [holder, setHolder] = useState(current?.account_holder ?? "");
  const [clabe, setClabe] = useState(current?.clabe ?? "");
  const [fieldErrors, setFieldErrors] = useState<OverrideErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const message = (e: OverrideErrors[keyof OverrideErrors]) =>
    e ? (e.key === "clabeLength" ? t("clabeLength", { count: e.count ?? 0 }) : t(e.key as "bankRequired")) : null;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setServerError(null);
    const found = validateOverride({ bank, holder, clabe });
    setFieldErrors(found);
    const first = (["bank", "holder", "clabe"] as const).find((k) => found[k]);
    if (first) {
      document.getElementById(`${id}-${first}`)?.focus();
      return;
    }
    setSaving(true);
    try {
      await patchCollectionConfig(item.local_field.local_field_id, {
        use_own_account: true,
        bank_name: bank.trim(),
        account_holder: holder.trim(),
        bank_account_clabe: clabe.replace(/\s+/g, ""),
      });
      toast.success(t("saved", { field: item.local_field.name }));
      onDone();
      router.refresh();
    } catch (error) {
      setServerError(errors.fromError(error, "collection").message);
    } finally {
      setSaving(false);
    }
  }

  const field = (key: "bank" | "holder" | "clabe", label: string, value: string, set: (v: string) => void, extra?: ReactNode) => {
    const error = message(fieldErrors[key]);
    const inputId = `${id}-${key}`;
    return (
      <div className="space-y-1.5">
        <Label htmlFor={inputId}>{label}</Label>
        <Input
          id={inputId}
          value={value}
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          aria-describedby={[error ? `${inputId}-error` : null, extra ? `${inputId}-hint` : null].filter(Boolean).join(" ") || undefined}
          {...(key === "clabe" ? { inputMode: "numeric" as const, maxLength: 24, className: "tabular-nums" } : {})}
          onChange={(e) => {
            set(e.target.value);
            if (fieldErrors[key]) setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
          }}
        />
        {extra ? (
          <p id={`${inputId}-hint`} className="text-xs text-muted-foreground">
            {extra}
          </p>
        ) : null}
        {error ? (
          <p id={`${inputId}-error`} className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
      </div>
    );
  };

  return (
    <form noValidate onSubmit={submit} aria-label={t("label")} className="space-y-3 rounded-lg border p-4">
      <h3 className="text-sm font-semibold tracking-tight text-foreground">{t("label")}</h3>
      {field("bank", t("bank"), bank, setBank)}
      {field("holder", t("holder"), holder, setHolder)}
      {field("clabe", t("clabe"), clabe, setClabe, t("clabeHint"))}
      {serverError ? (
        <p role="alert" className="text-sm text-destructive">
          {serverError}
        </p>
      ) : null}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" disabled={saving} onClick={onDone}>
          {t("cancel")}
        </Button>
        <Button type="submit" loading={saving}>
          {t("save")}
        </Button>
      </div>
    </form>
  );
}

// ─── Entrega ─────────────────────────────────────────────────────────────────

function DeliverySection({ item }: { item: MaterialCollectionItem }) {
  const t = useTranslations("materials.collection.delivery");
  const format = useFormatter();
  const [open, setOpen] = useState(false);
  const canConfigure = item.viewer.can_configure;

  return (
    <SectionCard icon={Truck} title={t("heading")}>
      <Rows
        rows={[
          { label: t("shipping"), value: <span className="tabular-nums">{formatMaterialsMoney(item.envio_centavos_default)}</span> },
          {
            label: t("pickup"),
            value: item.pickup_address ? (
              <span className="whitespace-pre-line">{item.pickup_address}</span>
            ) : (
              <span className="font-normal text-muted-foreground">{t("noPickup")}</span>
            ),
          },
        ]}
      />
      {item.pickup_address ? null : <QuietNote>{t("noPickupHint")}</QuietNote>}
      <QuietNote>{t("note")}</QuietNote>
      {item.updated_at || canConfigure ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
          <span className="text-xs text-muted-foreground">
            {item.updated_at ? t("updated", { date: format.dateTime(new Date(item.updated_at), LONG_DATE) }) : null}
          </span>
          {canConfigure ? (
            <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
              {t("edit")}
            </Button>
          ) : null}
        </div>
      ) : null}
      {canConfigure ? <DeliveryDialog item={item} open={open} onOpenChange={setOpen} /> : null}
    </SectionCard>
  );
}

function DeliveryDialog({
  item,
  open,
  onOpenChange,
}: {
  item: MaterialCollectionItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("materials.collection.delivery");
  const router = useRouter();
  const errors = useMaterialsErrorMessage();
  const id = useId();
  const [shipping, setShipping] = useState(centavosToPesos(item.envio_centavos_default));
  const [pickup, setPickup] = useState(item.pickup_address ?? "");
  const [fieldErrors, setFieldErrors] = useState<ReturnType<typeof validateDelivery>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function reset() {
    setShipping(centavosToPesos(item.envio_centavos_default));
    setPickup(item.pickup_address ?? "");
    setFieldErrors({});
    setServerError(null);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setServerError(null);
    const found = validateDelivery({ shipping, pickup });
    setFieldErrors(found);
    if (found.shipping || found.pickup) {
      document.getElementById(`${id}-${found.shipping ? "shipping" : "pickup"}`)?.focus();
      return;
    }
    setSaving(true);
    try {
      await patchCollectionConfig(item.local_field.local_field_id, {
        envio_centavos_default: pesosToCentavos(shipping)!,
        pickup_address: pickup.trim(),
      });
      toast.success(t("saved", { field: item.local_field.name }));
      onOpenChange(false);
      router.refresh();
    } catch (error) {
      setServerError(errors.fromError(error, "collection").message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (saving) return;
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <form noValidate onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle className="font-semibold tracking-tight">{t("title", { field: item.local_field.name })}</DialogTitle>
            <DialogDescription>{t("subtitle")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-shipping`}>{t("shippingCost")}</Label>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">
                $
              </span>
              <Input
                id={`${id}-shipping`}
                inputMode="decimal"
                autoComplete="off"
                className="pl-7 tabular-nums"
                value={shipping}
                aria-invalid={fieldErrors.shipping ? true : undefined}
                aria-describedby={fieldErrors.shipping ? `${id}-shipping-error` : undefined}
                onChange={(e) => setShipping(e.target.value)}
              />
            </div>
            {fieldErrors.shipping ? (
              <p id={`${id}-shipping-error`} className="text-sm text-destructive">
                {t("shippingInvalid")}
              </p>
            ) : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-pickup`}>{t("pickupAddress")}</Label>
            <Textarea
              id={`${id}-pickup`}
              rows={3}
              value={pickup}
              aria-invalid={fieldErrors.pickup ? true : undefined}
              aria-describedby={fieldErrors.pickup ? `${id}-pickup-error` : undefined}
              onChange={(e) => setPickup(e.target.value)}
            />
            {fieldErrors.pickup ? (
              <p id={`${id}-pickup-error`} className="text-sm text-destructive">
                {t("pickupShort")}
              </p>
            ) : null}
          </div>
          {serverError ? (
            <p role="alert" className="text-sm text-destructive">
              {serverError}
            </p>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => {
                reset();
                onOpenChange(false);
              }}
            >
              {t("cancel")}
            </Button>
            <Button type="submit" loading={saving}>
              {t("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
