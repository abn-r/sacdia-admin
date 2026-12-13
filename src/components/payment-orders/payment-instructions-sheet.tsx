"use client";

import { useTranslations } from "next-intl";

import { PaymentInstructionsPanel } from "@/components/payment-orders/payment-instructions-panel";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { LocalField } from "@/lib/api/geography";
import type { PaymentOrderConfig } from "@/lib/api/field-payment-orders";

type PaymentInstructionsSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Actors without a field of their own must name one. */
  requiresLocalFieldId: boolean;
  localFieldOptions: LocalField[];
  onSaved?: (config: PaymentOrderConfig) => void;
};

/** The payment instructions of a Local Field, edited from Órdenes de pago. */
export function PaymentInstructionsSheet({
  open,
  onOpenChange,
  requiresLocalFieldId,
  localFieldOptions,
  onSaved,
}: PaymentInstructionsSheetProps) {
  const t = useTranslations("payment_orders.config");
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="data-[side=right]:sm:max-w-xl">
        <SheetHeader className="border-b px-6 py-5">
          <SheetTitle>{t("sheetTitle")}</SheetTitle>
          <SheetDescription>{t("sheetDescription")}</SheetDescription>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {open ? (
            <PaymentInstructionsPanel
              requiresLocalFieldId={requiresLocalFieldId}
              localFieldOptions={localFieldOptions}
              {...(onSaved ? { onSaved } : {})}
            />
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}
