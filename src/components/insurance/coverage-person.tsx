"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { ExternalLink } from "lucide-react";

import { PersonStatusBadge } from "@/components/insurance/person-status-badge";
import { useInsuranceDay } from "@/components/insurance/insurance-year-line";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { InsurancePerson } from "@/lib/api/insurance-coverage";
import { daysUntil } from "@/lib/insurance/config";
import { daysSince } from "@/lib/insurance/coverage";
import { useRoleLabel } from "@/lib/auth/role-labels";
import { LONG_WAIT_DAYS } from "@/lib/payment-orders/queue";
import { cn } from "@/lib/utils";

export const PAYMENT_ORDER_HREF = (orderId: string) =>
  `/dashboard/payment-orders?orderId=${encodeURIComponent(orderId)}`;

/** What the person's section offers the detail: its name, whether it has a price, its free insurances. */
export type PersonSectionContext = {
  clubName: string;
  fieldName: string;
  sectionName: string;
  yearLabel: string;
  hasPrice: boolean;
  freeInSection: number;
};

export function personInitials(name: string | null): string {
  return (name ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function PersonAvatar({ person, className }: { person: InsurancePerson; className?: string }) {
  return (
    <Avatar className={cn("size-7", className)}>
      {person.picture ? <AvatarImage src={person.picture} alt="" /> : null}
      <AvatarFallback className="text-2xs">{personInitials(person.name)}</AvatarFallback>
    </Avatar>
  );
}

/** Folio shown in the people table: the order of the coverage or the open order. */
/**
 * The API sends the raw club role name for the directiva (`deputy-director`)
 * and the class name, already readable, for members.
 */
export function usePersonRoleLabel(): (person: { role_label: string | null; is_staff: boolean }) => string {
  const roleLabel = useRoleLabel();
  return (person) => (person.is_staff ? roleLabel(person.role_label) : (person.role_label ?? ""));
}

export function personFolio(person: InsurancePerson): string | null {
  return person.coverage?.order_folio ?? person.active_order?.folio ?? null;
}

/** Days a proof has waited in review, or null when the API does not say since when. */
export function reviewDays(person: InsurancePerson, now: Date = new Date()): number | null {
  const since = person.active_order?.proof_submitted_at;
  return since ? daysSince(since, now) : null;
}

/** «Detalle» column: one line and an optional muted second line. */
export function usePersonDetail() {
  const t = useTranslations("insurance_coverage.person");
  const day = useInsuranceDay();
  return (
    person: InsurancePerson,
    context: Pick<PersonSectionContext, "clubName" | "hasPrice">,
  ): { main: string; sub: string | null; tone: "warning" | null } => {
    const order = person.active_order;
    switch (person.status) {
      case "covered": {
        const c = person.coverage;
        if (!c) return { main: t("origin.paidHere"), sub: null, tone: null };
        if (c.source === "reassigned") {
          return {
            main: t("origin.reassignedShort", { from: c.reassigned_from_name ?? "—" }),
            sub: null,
            tone: null,
          };
        }
        if (c.source === "paid_elsewhere") {
          const section = c.paid_in_section_name ?? "";
          if (!c.paid_in_club_name || !section) {
            return { main: t("origin.paidOther"), sub: null, tone: null };
          }
          return {
            main:
              c.paid_in_club_name === context.clubName
                ? t("origin.paidSameClub", { section })
                : t("origin.paidElsewhere", { club: c.paid_in_club_name, section }),
            sub: null,
            tone: null,
          };
        }
        return { main: t("origin.paidHere"), sub: null, tone: null };
      }
      case "in_order":
      case "proof_rejected": {
        if (!order?.expires_at) return { main: t(`status.${person.status}`), sub: null, tone: null };
        const days = Math.max(0, daysUntil(order.expires_at));
        return {
          main: t("expires", { count: days }),
          sub: t(person.status === "in_order" ? "expiresSubOrder" : "expiresSubRejected", {
            date: day(order.expires_at),
          }),
          tone: days <= 2 ? "warning" : null,
        };
      }
      case "in_review": {
        const days = reviewDays(person);
        if (days === null) return { main: t("reviewing"), sub: t("reviewingSub"), tone: null };
        return {
          main: t("reviewDays", { count: days }),
          sub: t("reviewSince", { date: day(order?.proof_submitted_at ?? "") }),
          tone: days >= LONG_WAIT_DAYS ? "warning" : null,
        };
      }
      case "uninsured":
        return {
          main: context.hasPrice ? t("noOrder") : t("noPrice"),
          sub: null,
          tone: context.hasPrice ? null : "warning",
        };
    }
  };
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] gap-3 py-2 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-foreground tabular-nums">{children}</dd>
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-1">
      <h3 className="font-semibold text-foreground text-sm tracking-tight">{title}</h3>
      <dl className="divide-y">{children}</dl>
    </section>
  );
}

/**
 * The person's insurance as it stands now: what it means, where it came from
 * and the open order. No proofs and no actions; the order opens in Órdenes de pago.
 */
export function CoveragePersonSheet({
  person,
  context,
  canReviewOrders,
  onOpenChange,
}: {
  person: InsurancePerson | null;
  context: PersonSectionContext | null;
  canReviewOrders: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("insurance_coverage");
  const personRole = usePersonRoleLabel();
  const day = useInsuranceDay();
  const open = person !== null && context !== null;

  let body: React.ReactNode = null;
  let say = "";
  if (person && context) {
    const c = person.coverage;
    const order = person.active_order;
    const folio = order?.folio ?? c?.order_folio ?? "—";
    const inDays = (value: string) =>
      t("sheet.inDays", { count: Math.max(0, daysUntil(value)) });

    switch (person.status) {
      case "covered": {
        say = t("sheet.say.covered", {
          year: context.yearLabel,
          date: c?.valid_until ? day(c.valid_until) : "—",
        });
        const origin =
          c?.source === "reassigned"
            ? t("sheet.originReassigned")
            : c?.source === "paid_elsewhere"
              ? t("sheet.originPaidOther")
              : t("sheet.originPaidHere");
        body = (
          <>
            <Group title={t("sheet.insurance")}>
              <Row label={t("sheet.origin")}>{origin}</Row>
              {c?.source === "paid_elsewhere" && (c.paid_in_club_name || c.paid_in_section_name) ? (
                <Row label={t("sheet.where")}>
                  {[c.paid_in_club_name, c.paid_in_section_name].filter(Boolean).join(" · ")}
                </Row>
              ) : null}
              {c?.order_folio ? <Row label={t("sheet.order")}>{c.order_folio}</Row> : null}
              {c?.approved_at ? <Row label={t("sheet.approved")}>{day(c.approved_at)}</Row> : null}
              {c?.valid_until ? <Row label={t("sheet.validUntil")}>{day(c.valid_until)}</Row> : null}
              {c?.classification === "EXTRAORDINARY" ? (
                <Row label={t("sheet.term")}>
                  <span className="font-medium text-warning">{t("sheet.late")}</span>
                </Row>
              ) : null}
            </Group>
            {c?.source === "reassigned" ? (
              <Group title={t("sheet.reassignment")}>
                {c.reassigned_from_name ? (
                  <Row label={t("sheet.wasOf")}>{c.reassigned_from_name}</Row>
                ) : null}
                {c.reassigned_by_name ? (
                  <Row label={t("sheet.passedBy")}>
                    {c.reassigned_by_name}{" "}
                    <span className="text-muted-foreground">· {t("sheet.directiva")}</span>
                  </Row>
                ) : null}
                {c.reassigned_at ? <Row label={t("sheet.date")}>{day(c.reassigned_at)}</Row> : null}
              </Group>
            ) : null}
          </>
        );
        break;
      }
      case "in_order":
        say = order?.expires_at
          ? t("sheet.say.inOrder", { folio, date: day(order.expires_at) })
          : t("sheet.say.inOrderNoDate", { folio });
        body = (
          <Group title={t("sheet.orderGroup")}>
            <Row label={t("sheet.folio")}>{folio}</Row>
            {order?.expires_at ? (
              <Row label={t("sheet.expires")}>
                {day(order.expires_at)}{" "}
                <span className="text-muted-foreground">· {inDays(order.expires_at)}</span>
              </Row>
            ) : null}
          </Group>
        );
        break;
      case "in_review": {
        say = t("sheet.say.inReview", { folio, field: context.fieldName });
        const days = reviewDays(person);
        body = (
          <Group title={t("sheet.orderGroup")}>
            <Row label={t("sheet.folio")}>{folio}</Row>
            {days !== null && order?.proof_submitted_at ? (
              <Row label={t("sheet.inReview")}>
                <span className={cn(days >= LONG_WAIT_DAYS && "font-medium text-warning")}>
                  {t("person.reviewDays", { count: days })}
                </span>{" "}
                <span className="text-muted-foreground">
                  · {t("person.reviewSince", { date: day(order.proof_submitted_at) })}
                </span>
              </Row>
            ) : null}
          </Group>
        );
        break;
      }
      case "proof_rejected":
        say = order?.expires_at
          ? t("sheet.say.rejected", { folio, date: day(order.expires_at) })
          : t("sheet.say.rejectedNoDate", { folio });
        body = (
          <Group title={t("sheet.orderGroup")}>
            <Row label={t("sheet.folio")}>{folio}</Row>
            {order?.expires_at ? (
              <Row label={t("sheet.rejectedTerm")}>
                {day(order.expires_at)}{" "}
                <span className="text-muted-foreground">· {inDays(order.expires_at)}</span>
              </Row>
            ) : null}
          </Group>
        );
        break;
      case "uninsured":
        say = context.hasPrice
          ? t("sheet.say.uninsured")
          : t("sheet.say.noPrice", {
              field: context.fieldName,
              section: context.sectionName,
              year: context.yearLabel,
            });
        if (context.hasPrice && context.freeInSection > 0) {
          say = `${say} ${t("sheet.say.uninsuredFree", { count: context.freeInSection })}`;
        }
        break;
    }
  }

  const order = person?.active_order ?? null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="data-[side=right]:w-full data-[side=right]:sm:max-w-md">
        {person && context ? (
          <>
            <SheetHeader className="gap-3 border-b">
              <div className="flex items-center gap-3 pr-8">
                <PersonAvatar person={person} className="size-10" />
                <div className="min-w-0">
                  <SheetTitle className="truncate font-semibold tracking-tight">
                    {person.name ?? t("person.noName")}
                  </SheetTitle>
                  <SheetDescription className="truncate">
                    {t("sheet.context", {
                      club: context.clubName,
                      section: context.sectionName,
                      year: context.yearLabel,
                    })}
                  </SheetDescription>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-muted-foreground text-xs">
                <PersonStatusBadge status={person.status} />
                {personRole(person) ? <span>{personRole(person)}</span> : null}
                {person.is_staff ? <span>· {t("person.staff")}</span> : null}
              </div>
            </SheetHeader>
            <div className="flex-1 space-y-5 overflow-y-auto px-4 pb-4">
              <p className="text-foreground text-sm leading-relaxed" data-testid="person-sheet-say">
                {say}
              </p>
              {body}
            </div>
            {order ? (
              <SheetFooter className="border-t">
                {canReviewOrders ? (
                  <Button asChild variant="outline">
                    <Link href={PAYMENT_ORDER_HREF(order.order_id)}>
                      <ExternalLink aria-hidden />
                      {t("sheet.openOrder")}
                    </Link>
                  </Button>
                ) : (
                  <p className="text-muted-foreground text-xs">{t("sheet.reviewWho")}</p>
                )}
              </SheetFooter>
            ) : null}
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
