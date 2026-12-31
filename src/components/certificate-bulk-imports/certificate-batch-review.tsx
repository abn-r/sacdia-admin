"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { CheckCircle2, ChevronRight, Clock, RotateCcw, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBadge, type StatusIntent } from "@/components/ui/status-badge";
import { DetailHeader } from "@/components/shared/detail-header";
import { CertificateBatchHistory } from "@/components/certificate-bulk-imports/certificate-batch-history";
import {
  CertificateBatchProof,
  type ProofViewerTarget,
} from "@/components/certificate-bulk-imports/certificate-batch-proof";
import {
  CertificateItemCard,
  CertificateItemMini,
  type ItemDecisionResult,
} from "@/components/certificate-bulk-imports/certificate-item-card";
import { CertificateSectionLogo } from "@/components/certificate-bulk-imports/certificate-section-logo";
import {
  batchSituation,
  isInstitutionalItem,
  contentCounts,
  type BatchSituation,
} from "@/components/certificate-bulk-imports/certificate-batch-model";
import { useCertificateDates } from "@/components/certificate-bulk-imports/certificate-dates";
import {
  applyItemDecisions,
  buildItemDecision,
  firstName,
  formatUserName,
  isReviewableItem,
  resolveProofTarget,
  undeliveredDecisionIds,
  type ItemDecision,
} from "@/components/certificate-bulk-imports/helpers";
import { useScreenAccess } from "@/lib/auth/screen-catalog/use-screen-access";
import type { CertificateBulkImportBatch, CertificateBulkImportItem } from "@/lib/api/certificate-bulk-imports";

/** If a refresh still returns rows the reviewer already decided, re-ask this many times. */
const MAX_DECISION_REFRESH_RETRIES = 3;
const DECISION_REFRESH_RETRY_MS = 1500;

const bold = (chunks: ReactNode) => <b className="font-semibold">{chunks}</b>;

const SITUATION: Record<BatchSituation, { intent: StatusIntent; icon: LucideIcon }> = {
  decide: { intent: "info", icon: Clock },
  member: { intent: "warning", icon: RotateCcw },
  done: { intent: "success", icon: CheckCircle2 },
};

/** «2 especialidades y 1 clase», in the viewer's language. */
export function useBatchContentLabel() {
  const t = useTranslations("certificate_bulk_imports.row");
  const locale = useLocale();
  return (items: ReadonlyArray<{ item_type: string }>) => {
    const { honors, classes } = contentCounts(items);
    const parts = [honors ? t("honors", { count: honors }) : "", classes ? t("classes", { count: classes }) : ""].filter(Boolean);
    return new Intl.ListFormat(locale, { style: "long", type: "conjunction" }).format(parts);
  };
}

/**
 * Detail of one batch: the certificates to decide, each with its own inline
 * decision, and the sticky proof viewer. Decisions are per certificate; the
 * batch is never approved as a whole.
 */
export function CertificateBatchReview({
  batch,
  nextBatchId = null,
  listHref = "/dashboard/certificate-bulk-imports",
}: {
  batch: CertificateBulkImportBatch;
  /** First batch of the «Por decidir» tab other than this one. */
  nextBatchId?: string | null;
  listHref?: string;
}) {
  const t = useTranslations("certificate_bulk_imports");
  const tCrumbs = useTranslations("nav.breadcrumbs");
  const router = useRouter();
  const dates = useCertificateDates();
  const locale = useLocale();
  const contentLabel = useBatchContentLabel();
  const { canCapability } = useScreenAccess();
  const canApprove = canCapability("certificate-bulk-imports", "approve");
  const canReject = canCapability("certificate-bulk-imports", "reject");
  const [, startTransition] = useTransition();
  const [historyOpen, setHistoryOpen] = useState(false);
  // Decisions taken in this session, kept until the server data reflects them.
  const [decisions, setDecisions] = useState<Record<string, ItemDecision>>({});
  const [retryTick, setRetryTick] = useState(0);
  const retryCount = useRef(0);
  const bannerRef = useRef<HTMLDivElement>(null);
  // What to focus after the next render: a card (by item id) or, with null, the closing banner.
  const focusRequest = useRef<{ itemId: string | null } | null>(null);
  const [focusTick, setFocusTick] = useState(0);

  const institutionalIds = useMemo(
    () => new Set((batch.items ?? []).filter(isInstitutionalItem).map((item) => item.item_id)),
    [batch.items],
  );
  const items = useMemo(
    () => applyItemDecisions(batch.items ?? [], decisions).filter((item) => !institutionalIds.has(item.item_id)),
    [batch.items, decisions, institutionalIds],
  );
  const files = useMemo(
    () => (batch.files ?? []).filter((file) => file.jurisdiction !== "INSTITUTIONAL"),
    [batch.files],
  );
  const events = useMemo(
    () => (batch.events ?? []).filter((event) => !event.item_id || !institutionalIds.has(event.item_id)),
    [batch.events, institutionalIds],
  );
  const institutionalCount = Math.max(batch.institutional_item_count ?? 0, institutionalIds.size);

  const open = items.filter(isReviewableItem);
  const decided = items
    .filter((item) => !isReviewableItem(item))
    .sort((a, b) => (b.reviewed_at ?? "").localeCompare(a.reviewed_at ?? ""));
  const approvedCount = items.filter((item) => item.status === "APPROVED").length;
  const rejectedCount = items.filter((item) => item.status === "REJECTED").length;
  const situation = batchSituation(items);
  const member = formatUserName(batch.user, t("detail.unnamed"));
  const first = firstName(batch.user, member);
  const canDecide = canApprove || canReject;

  // Reconcile local decisions with the server.
  const hasUndelivered = undeliveredDecisionIds(batch.items ?? [], decisions).length > 0;
  const [seenItems, setSeenItems] = useState(batch.items);
  if (seenItems !== batch.items) {
    setSeenItems(batch.items);
    const keep = new Set(undeliveredDecisionIds(batch.items ?? [], decisions));
    if (Object.keys(decisions).some((id) => !keep.has(id))) {
      setDecisions(Object.fromEntries(Object.entries(decisions).filter(([id]) => keep.has(id))));
    }
  }
  useEffect(() => {
    if (!hasUndelivered) {
      retryCount.current = 0;
      return;
    }
    if (retryCount.current >= MAX_DECISION_REFRESH_RETRIES) return;
    const timer = setTimeout(() => {
      retryCount.current += 1;
      startTransition(() => router.refresh());
      setRetryTick((tick) => tick + 1);
    }, DECISION_REFRESH_RETRY_MS * (retryCount.current + 1));
    return () => clearTimeout(timer);
  }, [hasUndelivered, batch, retryTick, router]);

  // The viewer follows the certificate in view.
  const [viewer, setViewer] = useState<{ itemId: string | null; target: ProofViewerTarget | null }>(() => {
    const start = items.find(isReviewableItem) ?? items[0];
    const proof = start ? resolveProofTarget(start, files) : null;
    return {
      itemId: start?.item_id ?? null,
      target: proof ? { ...proof, navigationKey: `${start?.item_id ?? ""}:0` } : null,
    };
  });
  const navCounter = useRef(1);

  function showItem(item: CertificateBulkImportItem, force = false) {
    if (!force && viewer.itemId === item.item_id) return;
    const proof = resolveProofTarget(item, files);
    if (!proof) return;
    setViewer({ itemId: item.item_id, target: { ...proof, navigationKey: `${item.item_id}:${navCounter.current++}` } });
  }

  function changeProof(fileId: string, page: number) {
    const owner = open.find((item) => item.source_file_id === fileId && (item.source_page ?? 1) === page);
    setViewer({
      itemId: owner?.item_id ?? viewer.itemId,
      target: { fileId, page, navigationKey: `pager:${navCounter.current++}` },
    });
  }

  function handleDecided(action: "approve" | "reject", item: CertificateBulkImportItem, result: ItemDecisionResult) {
    retryCount.current = 0;
    const decision = buildItemDecision(action, result);
    const nextDecisions = { ...decisions, [item.item_id]: { ...decision, reviewed_at: decision.reviewed_at ?? new Date().toISOString() } };
    setDecisions(nextDecisions);
    // Next open card after this one (wrapping), else the closing banner.
    const after = items.slice(items.findIndex((candidate) => candidate.item_id === item.item_id) + 1);
    const before = items.slice(0, items.findIndex((candidate) => candidate.item_id === item.item_id));
    const next = [...after, ...before].find(
      (candidate) => isReviewableItem(candidate) && candidate.item_id !== item.item_id,
    );
    if (next) showItem(next, true);
    focusRequest.current = { itemId: next?.item_id ?? null };
    setFocusTick((tick) => tick + 1);
    startTransition(() => router.refresh());
  }

  // After a decision: focus the next card's primary action, or the closing banner.
  useEffect(() => {
    const request = focusRequest.current;
    if (!request) return;
    focusRequest.current = null;
    const target = request.itemId
      ? document.getElementById(`item-${request.itemId}`)?.querySelector<HTMLElement>("[data-primary-action]")
      : bannerRef.current;
    target?.focus();
  }, [focusTick]);

  const sit = SITUATION[situation];
  const sentOn = batch.submitted_at ? dates.civil(batch.submitted_at) : "—";
  const pages = files.reduce((sum, file) => sum + (file.page_count ?? 1), 0);
  const filesLabel =
    pages > files.length
      ? t("detail.filesAndPages", { files: t("detail.files", { count: files.length }), pages })
      : t("detail.files", { count: files.length });
  const result = new Intl.ListFormat(locale, { style: "long", type: "conjunction" }).format(
    [
      approvedCount ? t("banner.approvedCount", { count: approvedCount }) : "",
      rejectedCount ? t("banner.rejectedCount", { count: rejectedCount }) : "",
    ].filter(Boolean),
  );

  const readingFailed = batch.ocr_state === "failed";
  const facts = (
    <span className="flex flex-col gap-2">
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {batch.member_club?.club_type?.name ? (
          <CertificateSectionLogo clubTypeName={batch.member_club.club_type.name} size={18} />
        ) : null}
        {batch.member_club?.club_name ? <span>{batch.member_club.club_name}</span> : null}
        {batch.local_field?.name ? <Sep>{batch.local_field.name}</Sep> : null}
        <Sep>{t("detail.sentOn", { date: sentOn })}</Sep>
        <Sep>{filesLabel}</Sep>
      </span>
      <span className="flex flex-wrap items-center gap-2 text-sm">
        <StatusBadge intent={sit.intent} icon={sit.icon} label={t(`situation.${situation}`)} />
        <span>
          {open.length > 0
            ? t("detail.progressOpen", { open: open.length, total: items.length })
            : t("detail.progressDone", { total: items.length })}
        </span>
      </span>
    </span>
  );

  return (
    <div className="flex flex-col gap-5">
      <DetailHeader
        breadcrumbs={[
          { label: tCrumbs("home"), href: "/dashboard" },
          { label: t("detail.crumb"), href: listHref },
          { label: member },
        ]}
        title={member}
        subtitle={facts}
        actions={
          <Button type="button" variant="outline" className="max-md:min-h-11" onClick={() => setHistoryOpen(true)}>
            <Clock aria-hidden="true" />
            {t("detail.history")}
          </Button>
        }
      />

      <div className="grid gap-5 min-[1100px]:grid-cols-[minmax(0,1fr)_minmax(340px,440px)] min-[1100px]:items-start">
        <div className="flex min-w-0 flex-col gap-3" aria-label={t("detail.cardsLabel")}>
          {open.length > 0 ? (
            <>
              <h2 className="flex items-center gap-2 font-semibold text-base tracking-tight">
                {t("detail.groupOpen")}
                <span className="font-normal text-muted-foreground tabular-nums">{open.length}</span>
              </h2>
              {open.map((item) => (
                <CertificateItemCard
                  key={item.item_id}
                  batchId={batch.batch_id}
                  item={item}
                  files={files}
                  events={events}
                  memberName={first}
                  readingFailed={readingFailed}
                  focused={viewer.itemId === item.item_id}
                  canApprove={canApprove}
                  canReject={canReject}
                  onShowPage={showItem}
                  onDecided={handleDecided}
                />
              ))}
            </>
          ) : canDecide ? (
            <div
              ref={bannerRef}
              id="batch-done"
              tabIndex={-1}
              role="status"
              className="flex flex-wrap items-center gap-3 rounded-lg bg-success/10 px-3 py-2.5 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden="true" />
              <span className="min-w-[220px] flex-1">
                {t.rich("banner.text", { result, name: first, fix: rejectedCount > 0 ? "yes" : "no", b: bold })}
              </span>
              {nextBatchId ? (
                <Button asChild variant="outline" className="max-md:min-h-11">
                  <Link href={`/dashboard/certificate-bulk-imports/${nextBatchId}`}>
                    {t("banner.next")}
                    <ChevronRight aria-hidden="true" />
                  </Link>
                </Button>
              ) : null}
            </div>
          ) : null}

          {decided.length > 0 && (
            <>
              <h2 className="mt-2 flex items-center gap-2 font-semibold text-base tracking-tight">
                {t("detail.groupDecided")}
                <span className="font-normal text-muted-foreground tabular-nums">{decided.length}</span>
              </h2>
              <ul className="flex flex-col gap-2">
                {decided.map((item) => (
                  <CertificateItemMini key={item.item_id} item={item} />
                ))}
              </ul>
            </>
          )}

          {institutionalCount > 0 && (
            <p className="text-muted-foreground text-xs">
              {t.rich("gm.note", {
                count: institutionalCount,
                link: (chunks) => (
                  <Link
                    href="/dashboard/institutional-certificate-requests"
                    className="font-medium text-primary underline underline-offset-2"
                  >
                    {chunks}
                  </Link>
                ),
              })}
            </p>
          )}
        </div>

        <aside
          aria-label={t("detail.proofLabel")}
          className="min-w-0 max-[1099px]:order-first min-[1100px]:sticky min-[1100px]:top-20"
        >
          <CertificateBatchProof files={files} target={viewer.target} readingFailed={readingFailed} title={member} onChange={changeProof} />
        </aside>
      </div>

      <CertificateBatchHistory
        batch={batch}
        contentLabel={contentLabel(items)}
        filesLabel={t("detail.files", { count: files.length })}
        open={historyOpen}
        onOpenChange={setHistoryOpen}
      />
    </div>
  );
}

function Sep({ children }: { children: ReactNode }) {
  return (
    <>
      <span aria-hidden="true" className="text-muted-foreground">
        ·
      </span>
      <span>{children}</span>
    </>
  );
}
