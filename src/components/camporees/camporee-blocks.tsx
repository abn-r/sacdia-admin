"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  CalendarDays,
  CheckCircle2,
  Package,
  Clock,
  MapPin,
  Receipt,
  Scale,
  ShoppingBag,
  UserPlus,
  Users,
  Banknote,
} from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { ErrorState } from "@/components/shared/error-state";
import { StaleDataNotice } from "@/components/shared/stale-data-notice";
import { VenueCreateDialog } from "@/components/camporee-events/venue-create-dialog";
import {
  Group,
  GroupLabel,
  InfoRow,
  LabelButton,
  LabelLink,
  LinkRow,
  StateRow,
  ValueRow,
} from "@/components/camporees/camporee-panel-ui";
import { usePendingDecisions } from "@/components/camporees/camporee-pending-decisions";
import type { BackendCamporeeEvent } from "@/lib/api/camporee-events";
import type { CamporeeVenue } from "@/lib/api/camporee-venues";
import type { CamporeeStaffMember } from "@/lib/api/camporee-staff";
import { getCamporeeStaffDisplayName } from "@/lib/api/camporee-staff";
import type { CamporeeOrder } from "@/lib/api/camporee-orders";
import type { CamporeeClub, PendingApprovals } from "@/lib/api/camporees";
import type { CamporeePhase } from "@/lib/api/camporees";
import { normalizeCamporeeClubs } from "@/lib/camporees/club-display";
import { normalizeCamporeeMembers } from "@/lib/camporees/member-display";
import type { LoadFailure } from "@/lib/camporees/detail-data";
import type { CamporeeTab } from "@/lib/camporees/groups";
import type { NormalizedCamporee } from "@/lib/camporees/normalize";
import { isClubRegistrationClosed } from "@/lib/camporees/club-registration";
import { formatCalendarDate, formatMxnAmount } from "@/lib/format-locale";

export type Href = (tab: CamporeeTab, view?: string | null) => string;

/* -------------------------------------------------------------------------- */
/* Por atender                                                                */
/* -------------------------------------------------------------------------- */

export interface PendingBlockProps {
  camporeeId: number;
  isUnion: boolean;
  phase: CamporeePhase;
  pending: PendingApprovals;
  pendingFailure: LoadFailure | null;
  pendingStaleAt: Date | null;
  onRetry: () => void;
  onChanged: () => void;
  href: Href;
  /** Approve/reject buttons; false for actors who only read (see CamporeePendingQueue). */
  canDecide?: boolean;
  /** Extra link rows (judge gaps, orders, supplies): only the Ahora tab sets them. */
  links?: {
    judgeGapEvents: number;
    ordersToReview: number;
    canReviewOrders: boolean;
    unpaidPlans: number;
  };
}

export function PendingBlock({
  camporeeId,
  isUnion,
  phase,
  pending,
  pendingFailure,
  pendingStaleAt,
  onRetry,
  onChanged,
  href,
  canDecide = true,
  links,
}: PendingBlockProps) {
  const t = useTranslations("camporees.panel.pending");
  const ts = useTranslations("evaluation.camporees.summary.pending");
  const tp = useTranslations("evaluation.camporees.pending");
  const tm = useTranslations("camporees.membersPanel");
  const { requestApprove, requestReject, dialogs } = usePendingDecisions({
    camporeeId,
    isUnionCamporee: isUnion,
    onChanged,
  });

  const quiet = phase === "preparation" || phase === "finished";
  const members = quiet ? [] : normalizeCamporeeMembers(pending.members);
  const clubs = quiet ? [] : normalizeCamporeeClubs(pending.clubs);
  const payments = quiet ? [] : pending.payments;
  const paymentsAmount = payments.reduce((sum, p) => {
    const n = Number(p.amount);
    return sum + (Number.isFinite(n) ? n : 0);
  }, 0);
  const linkRows: Array<{ key: string; node: React.ReactNode }> = [];
  if (links && !quiet) {
    if ((phase === "registration_closed" || phase === "in_progress") && links.judgeGapEvents > 0) {
      linkRows.push({
        key: "judges",
        node: (
          <LinkRow
            href={href("puntuacion")}
            icon={Scale}
            tone="warning"
            title={t("judgeGaps", { count: links.judgeGapEvents })}
            subtitle={t("judgeGapsHint")}
          />
        ),
      });
    }
    if (links.canReviewOrders && links.ordersToReview > 0) {
      linkRows.push({
        key: "orders",
        node: (
          <LinkRow
            href="/dashboard/campamentos/pedidos/bandeja"
            icon={Receipt}
            tone="info"
            title={t("ordersToReview", { count: links.ordersToReview })}
            subtitle={t("ordersHint")}
          />
        ),
      });
    }
    if (links.unpaidPlans > 0) {
      linkRows.push({
        key: "plans",
        node: (
          <LinkRow
            href={href("logistica")}
            icon={Package}
            tone="warning"
            title={t("unpaidPlans", { count: links.unpaidPlans })}
            subtitle={t("unpaidPlansHint")}
          />
        ),
      });
    }
  }

  const count = members.length + clubs.length + (payments.length > 0 ? 1 : 0) + linkRows.length;
  const shown = members.length + clubs.length + payments.length + linkRows.length;

  let body: React.ReactNode;
  if (pendingFailure) {
    body = (
      <ErrorState
        variant="inline"
        kind={pendingFailure.kind}
        detail={pendingFailure.detail}
        title={pendingFailure.kind === "forbidden" ? undefined : ts("loadFailed")}
        onRetry={onRetry}
      />
    );
  } else if (shown === 0) {
    body = (
      <Group>
        <StateRow icon={CheckCircle2} tone="info" title={t("noneTitle")} text={t("noneText")} />
      </Group>
    );
  } else {
    body = (
      <Group>
        {members.map((member) => {
          const name = member.name?.trim() || member.user_id;
          const target = { type: "member" as const, row: member, name };
          return (
            <InfoRow
              key={`m-${member.user_id}`}
              icon={UserPlus}
              tone="info"
              title={name}
              subtitle={[t("lateMember"), member.club_name].filter(Boolean).join(" · ")}
              end={
                member.camporee_member_id && canDecide ? (
                  <>
                    <Button variant="ghost" size="sm" onClick={() => requestReject(target)}>
                      {tp("reject")}
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => requestApprove(target)}>
                      {tp("approve")}
                    </Button>
                  </>
                ) : undefined
              }
            />
          );
        })}
        {clubs.map((club) => {
          const name = club.section_name ?? club.club_name ?? String(club.camporee_club_id);
          const target = { type: "club" as const, row: club, name };
          return (
            <InfoRow
              key={`c-${club.camporee_club_id}`}
              icon={Building2}
              tone="info"
              title={name}
              subtitle={[t("lateClub"), club.registered_by_name].filter(Boolean).join(" · ")}
              end={
                canDecide ? (
                  <>
                    <Button variant="ghost" size="sm" onClick={() => requestReject(target)}>
                      {tp("reject")}
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => requestApprove(target)}>
                      {tp("approve")}
                    </Button>
                  </>
                ) : undefined
              }
            />
          );
        })}
        {payments.length > 0 && (
          <LinkRow
            href={href("inscripciones", "payments")}
            icon={Banknote}
            tone="info"
            title={ts("payments", { count: payments.length, amount: formatMxnAmount(paymentsAmount) })}
            subtitle={t("latePayment")}
          />
        )}
        {linkRows.map((row) => (
          <div key={row.key}>{row.node}</div>
        ))}
      </Group>
    );
  }

  // `tm` keeps the member copy loaded for the dialogs' toasts.
  void tm;

  return (
    <section>
      <GroupLabel>
        {t("title")}
        {count > 0 && <span className="ml-1.5 font-normal tabular-nums">{count}</span>}
      </GroupLabel>
      {pendingStaleAt && <StaleDataNotice at={pendingStaleAt} onRetry={onRetry} />}
      {body}
      {dialogs}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Secciones inscritas                                                        */
/* -------------------------------------------------------------------------- */

const INITIAL_SECTIONS = 8;

export function SectionsBlock({
  clubs,
  failure,
  phase,
  closedAt,
  manageHref,
}: {
  clubs: CamporeeClub[];
  failure: LoadFailure | null;
  phase: CamporeePhase;
  closedAt?: string | null;
  manageHref: string;
}) {
  const t = useTranslations("camporees.panel.sections");
  const te = useTranslations("evaluation.camporees.errors");
  const locale = useLocale();
  const [all, setAll] = useState(false);
  const frozen = isClubRegistrationClosed(closedAt);

  const label = (
    <>
      {t("title")}
      {!failure && phase !== "preparation" && (
        <span className="ml-1.5 font-normal tabular-nums">{clubs.length}</span>
      )}
    </>
  );

  if (failure) {
    return (
      <section>
        <GroupLabel>{label}</GroupLabel>
        <ErrorState kind={failure.kind} detail={failure.detail} title={te("clubs")} retry variant="inline" />
      </section>
    );
  }
  if (phase === "preparation" || clubs.length === 0) {
    return (
      <section>
        <GroupLabel>{label}</GroupLabel>
        <Group>
          <StateRow
            icon={Users}
            title={phase === "preparation" ? t("preparationTitle") : t("emptyTitle")}
            text={phase === "preparation" ? t("preparationText") : t("emptyText")}
          />
        </Group>
      </section>
    );
  }
  const list = all ? clubs : clubs.slice(0, INITIAL_SECTIONS);
  const statusOf = (club: CamporeeClub) => {
    const status = (club.status ?? "").toLowerCase();
    if (status.includes("reject")) return { intent: "destructive" as const, label: t("rejected") };
    if (status.includes("pending")) return { intent: "warning" as const, label: t("pending") };
    return { intent: "success" as const, label: t("approved") };
  };
  return (
    <section>
      <GroupLabel
        aside={
          frozen && closedAt ? (
            <span className="text-[13px] text-muted-foreground">
              {t("frozenOn", { date: formatCalendarDate(closedAt, locale, "short") })}
            </span>
          ) : (
            <LabelLink href={manageHref}>{t("manage")}</LabelLink>
          )
        }
      >
        {label}
      </GroupLabel>
      <Group>
        {list.map((club) => {
          const st = statusOf(club);
          return (
            <InfoRow
              key={club.camporee_club_id}
              title={club.section_name ?? club.club_name ?? String(club.camporee_club_id)}
              subtitle={club.section_name ? club.club_name : null}
              end={<StatusBadge intent={st.intent} size="xs" label={st.label} />}
            />
          );
        })}
        {clubs.length > INITIAL_SECTIONS && (
          <div className="flex items-center justify-between px-3.5 py-2 text-[13px] text-muted-foreground">
            <span className="tabular-nums">{t("countOf", { shown: list.length, total: clubs.length })}</span>
            <LabelButton onClick={() => setAll((v) => !v)}>
              {all ? t("showLess") : t("showAll", { count: clubs.length })}
            </LabelButton>
          </div>
        )}
      </Group>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Fechas y datos                                                             */
/* -------------------------------------------------------------------------- */

export function DatesBlock({ camporee, phase }: { camporee: NormalizedCamporee; phase: CamporeePhase }) {
  const t = useTranslations("camporees.panel.dates");
  const locale = useLocale();
  const date = (value?: string | null) => (value ? formatCalendarDate(value, locale, "short") : t("notSet"));
  const closed = phase !== "preparation" && phase !== "registration_open";
  return (
    <section>
      <GroupLabel>{t("title")}</GroupLabel>
      <Group>
        <ValueRow label={t("opens")}>{date(camporee.club_registration_opens_at)}</ValueRow>
        <ValueRow label={t("clubDeadline")}>{date(camporee.club_registration_deadline)}</ValueRow>
        <ValueRow label={t("frozen")}>
          {closed && camporee.club_registration_closed_at ? (
            date(camporee.club_registration_closed_at)
          ) : (
            <span className="font-normal text-muted-foreground">{t("notYet")}</span>
          )}
        </ValueRow>
        <ValueRow label={t("memberDeadline")}>{date(camporee.member_registration_deadline)}</ValueRow>
        <ValueRow label={t("paymentDeadline")}>{date(camporee.payment_deadline)}</ValueRow>
        <ValueRow label={t("agendaFrom")}>
          {camporee.agenda_visible_from
            ? t("from", { date: date(camporee.agenda_visible_from) })
            : t("notSet")}
        </ValueRow>
      </Group>
    </section>
  );
}

export function DatosBlock({
  camporee,
  ownerLabel,
  ownerName,
  editHref,
}: {
  camporee: NormalizedCamporee;
  ownerLabel: string;
  ownerName: string | null;
  /** Set when the user can edit the camporee. */
  editHref?: string;
}) {
  const t = useTranslations("camporees.panel.data");
  const tf = useTranslations("camporees.form");
  const locale = useLocale();
  const format = useFormatter();
  const sectionNames = [
    camporee.includes_adventurers ? tf("adventurers") : null,
    camporee.includes_pathfinders ? tf("pathfinders") : null,
    camporee.includes_master_guides ? tf("masterGuides") : null,
  ].filter((value): value is string => value !== null);
  const hasCoords =
    typeof camporee.lat === "number" &&
    Number.isFinite(camporee.lat) &&
    typeof camporee.long === "number" &&
    Number.isFinite(camporee.long);
  return (
    <section>
      <GroupLabel aside={editHref ? <LabelLink href={editHref}>{t("edit")}</LabelLink> : undefined}>
        {t("title")}
      </GroupLabel>
      <Group>
        <ValueRow label={ownerLabel}>{ownerName ?? "—"}</ValueRow>
        <ValueRow label={t("dates")}>
          {formatCalendarDate(camporee.start_date, locale, "short")} –{" "}
          {formatCalendarDate(camporee.end_date, locale, "short")}
        </ValueRow>
        <ValueRow label={t("place")} wrap>
          <span className="block">{camporee.local_camporee_place || "—"}</span>
          {hasCoords && (
            <Link
              href={`https://www.google.com/maps?q=${camporee.lat},${camporee.long}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-normal text-[13px] text-primary hover:underline"
            >
              {t("openMap")}
            </Link>
          )}
        </ValueRow>
        <ValueRow label={t("sections")}>
          {sectionNames.length ? format.list(sectionNames, { type: "conjunction" }) : "—"}
        </ValueRow>
        <ValueRow label={t("cost")}>
          {camporee.registration_cost != null && camporee.registration_cost > 0
            ? formatMxnAmount(camporee.registration_cost)
            : t("free")}
        </ValueRow>
        {camporee.description && (
          <ValueRow label={t("description")} wrap>
            <span className="font-normal">{camporee.description}</span>
          </ValueRow>
        )}
      </Group>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Cobro de inscripción                                                       */
/* -------------------------------------------------------------------------- */

export function MoneyBlock({
  failure,
  paidMembers,
  collected,
  ordersToReview,
  latePayments,
  href,
}: {
  failure: LoadFailure | null;
  paidMembers: number;
  collected: number;
  ordersToReview: number;
  latePayments: number;
  href: Href;
}) {
  const t = useTranslations("camporees.panel.money");
  const te = useTranslations("evaluation.camporees.errors");
  return (
    <section>
      <GroupLabel aside={<LabelLink href={href("inscripciones", "payments")}>{t("open")}</LabelLink>}>
        {t("title")}
      </GroupLabel>
      {failure ? (
        <ErrorState kind={failure.kind} detail={failure.detail} title={te("payments")} retry variant="inline" />
      ) : (
        <>
          <Group>
            <ValueRow label={t("paidMembers")}>{paidMembers}</ValueRow>
            <ValueRow label={t("collected")}>{formatMxnAmount(collected)}</ValueRow>
            <ValueRow label={t("ordersToReview")}>{ordersToReview}</ValueRow>
            <ValueRow label={t("latePayments")}>{latePayments}</ValueRow>
          </Group>
          <p className="mt-2 px-0.5 text-[13px] text-muted-foreground">{t("hint")}</p>
        </>
      )}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Sedes y personal                                                           */
/* -------------------------------------------------------------------------- */

export function VenuesBlock({
  venues,
  events,
  failure,
  camporeeId,
  isUnion,
  canWrite,
}: {
  venues: CamporeeVenue[];
  events: BackendCamporeeEvent[];
  failure: LoadFailure | null;
  camporeeId: number;
  isUnion: boolean;
  canWrite: boolean;
}) {
  const t = useTranslations("camporees.panel.venues");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <section>
      <GroupLabel
        aside={canWrite ? <LabelButton onClick={() => setOpen(true)}>{t("add")}</LabelButton> : undefined}
      >
        {t("title")}
        {!failure && <span className="ml-1.5 font-normal tabular-nums">{venues.length}</span>}
      </GroupLabel>
      {failure ? (
        <ErrorState kind={failure.kind} detail={failure.detail} title={t("loadFailed")} retry variant="inline" />
      ) : (
        <Group>
          {venues.length === 0 ? (
            <StateRow icon={MapPin} title={t("emptyTitle")} text={t("emptyText")} />
          ) : (
            venues.map((venue) => {
              const n = events.filter((e) => e.venue_id === venue.camporee_venue_id).length;
              return (
                <InfoRow
                  key={venue.camporee_venue_id}
                  title={venue.name}
                  subtitle={[
                    venue.scope === "union" ? t("unionVenue") : null,
                    venue.capacity ? t("capacity", { count: venue.capacity }) : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  end={<span className="text-[13px] text-muted-foreground">{t("events", { count: n })}</span>}
                />
              );
            })
          )}
        </Group>
      )}
      {canWrite && (
        <VenueCreateDialog
          open={open}
          onOpenChange={setOpen}
          camporeeId={camporeeId}
          isUnionCamporee={isUnion}
          onCreated={() => router.refresh()}
        />
      )}
    </section>
  );
}

export function StaffBlock({
  staff,
  failure,
  manageHref,
}: {
  staff: CamporeeStaffMember[];
  failure: LoadFailure | null;
  manageHref: string;
}) {
  const t = useTranslations("camporees.panel.staff");
  const tc = useTranslations("camporees.staffTab.categories");
  const categories = useMemo(() => {
    const order: string[] = [];
    for (const member of staff) if (!order.includes(member.category)) order.push(member.category);
    return order;
  }, [staff]);
  return (
    <section>
      <GroupLabel aside={<LabelLink href={manageHref}>{t("manage")}</LabelLink>}>
        {t("title")}
        {!failure && <span className="ml-1.5 font-normal tabular-nums">{staff.length}</span>}
      </GroupLabel>
      {failure ? (
        <ErrorState kind={failure.kind} detail={failure.detail} title={t("loadFailed")} retry variant="inline" />
      ) : (
        <>
          <Group>
            {staff.length === 0 ? (
              <StateRow icon={Users} title={t("emptyTitle")} text={t("emptyText")} />
            ) : (
              categories.map((category) => (
                <div key={category} className="grid gap-1 px-3.5 py-2.5 text-sm sm:grid-cols-[8rem_1fr]">
                  <span className="text-muted-foreground">{tc(category as never)}</span>
                  <span className="min-w-0 space-y-0.5">
                    {staff
                      .filter((member) => member.category === category)
                      .map((member) => (
                        <span key={member.camporee_staff_member_id} className="block truncate">
                          {getCamporeeStaffDisplayName(member)}
                          {member.role_label && (
                            <span className="text-muted-foreground"> · {member.role_label}</span>
                          )}
                        </span>
                      ))}
                  </span>
                </div>
              ))
            )}
          </Group>
          <p className="mt-2 px-0.5 text-[13px] text-muted-foreground">{t("hint")}</p>
        </>
      )}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Pedidos de artículos                                                       */
/* -------------------------------------------------------------------------- */

export function OrdersBlock({
  orders,
  canReview,
  href,
}: {
  orders: CamporeeOrder[] | null;
  canReview: boolean;
  href: Href;
}) {
  const t = useTranslations("camporees.panel.orders");
  const by = (...statuses: string[]) => (orders ?? []).filter((o) => statuses.includes(o.status)).length;
  return (
    <section>
      <GroupLabel
        aside={
          canReview ? (
            <LabelLink href="/dashboard/campamentos/pedidos/bandeja">{t("openTray")}</LabelLink>
          ) : (
            <LabelLink href={href("logistica", "merchandise")}>{t("seeOrders")}</LabelLink>
          )
        }
      >
        {t("title")}
      </GroupLabel>
      {orders === null ? (
        <Group>
          <StateRow icon={ShoppingBag} title={t("unavailableTitle")} text={t("unavailableText")} />
        </Group>
      ) : (
        <>
          <Group>
            <ValueRow label={t("toReview")}>{by("PROOF_SUBMITTED")}</ValueRow>
            <ValueRow label={t("toDeliver")}>{by("PAID")}</ValueRow>
            <ValueRow label={t("delivered")}>{by("DELIVERED")}</ValueRow>
          </Group>
          {!canReview && <p className="mt-2 px-0.5 text-[13px] text-muted-foreground">{t("consultHint")}</p>}
        </>
      )}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Preparación: lista de verificación                                         */
/* -------------------------------------------------------------------------- */

export function ChecklistBlock({
  camporee,
  venuesCount,
  staffCount,
  events,
  offeredArticles,
  href,
}: {
  camporee: NormalizedCamporee;
  venuesCount: number | null;
  staffCount: number | null;
  events: BackendCamporeeEvent[];
  offeredArticles: number | null;
  href: Href;
}) {
  const t = useTranslations("camporees.panel.checklist");
  const datesSet = Boolean(camporee.club_registration_deadline && camporee.payment_deadline);
  const unpublished = events.filter((e) => e.status !== "publicado").length;
  return (
    <section>
      <GroupLabel>{t("title")}</GroupLabel>
      <Group>
        <LinkRow
          href={href("datos")}
          icon={CalendarDays}
          title={t("dates")}
          trailing={
            <StatusBadge
              intent={datesSet ? "success" : "warning"}
              size="xs"
              label={datesSet ? t("datesSet") : t("datesMissing")}
            />
          }
        />
        <LinkRow
          href={href("programa")}
          icon={MapPin}
          title={t("venues")}
          trailing={venuesCount == null ? "—" : venuesCount}
        />
        <LinkRow
          href={href("programa", "staff")}
          icon={Users}
          title={t("staff")}
          trailing={staffCount == null ? "—" : t("people", { count: staffCount })}
        />
        <LinkRow
          href={href("programa")}
          icon={Clock}
          title={t("unpublished")}
          trailing={
            <StatusBadge
              intent={unpublished > 0 ? "warning" : "success"}
              size="xs"
              label={t("ofTotal", { count: unpublished, total: events.length })}
            />
          }
        />
        <LinkRow
          href={href("logistica")}
          icon={ShoppingBag}
          title={t("articles")}
          trailing={offeredArticles == null ? "—" : offeredArticles}
        />
      </Group>
      <p className="mt-2 px-0.5 text-[13px] text-muted-foreground">{t("hint")}</p>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* En curso: agenda de hoy                                                    */
/* -------------------------------------------------------------------------- */

function timeOf(value?: string | null): string {
  const m = value ? /T(\d{2}:\d{2})/.exec(value) : null;
  return m?.[1] ?? "";
}

export function AgendaTodayBlock({
  events,
  venues,
  dayNumber,
  href,
}: {
  events: BackendCamporeeEvent[];
  venues: CamporeeVenue[];
  dayNumber: number | null;
  href: Href;
}) {
  const t = useTranslations("camporees.panel.agendaToday");
  const today = events
    .filter((e) => dayNumber != null && e.day_number === dayNumber)
    .sort((a, b) => (a.starts_at ?? "").localeCompare(b.starts_at ?? ""));
  return (
    <section>
      <GroupLabel aside={<LabelLink href={href("programa")}>{t("full")}</LabelLink>}>{t("title")}</GroupLabel>
      <Group>
        {today.length === 0 ? (
          <StateRow icon={CalendarDays} title={t("emptyTitle")} text={t("emptyText")} />
        ) : (
          today.map((event) => {
            const venue = venues.find((v) => v.camporee_venue_id === event.venue_id)?.name;
            return (
              <InfoRow
                key={event.camporee_event_id}
                title={event.title}
                subtitle={[timeOf(event.starts_at), venue].filter(Boolean).join(" · ")}
                end={
                  event.scoring_enabled ? (
                    <StatusBadge intent="info" size="xs" label={t("pts", { points: event.max_points })} />
                  ) : undefined
                }
              />
            );
          })
        )}
      </Group>
    </section>
  );
}
