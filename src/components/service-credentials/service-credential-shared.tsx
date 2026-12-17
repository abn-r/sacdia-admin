"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";

import { StatusBadge, type StatusIntent } from "@/components/ui/status-badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ApiError } from "@/lib/api/client";
import {
  getServiceCredentialErrorCode,
  type ServiceCredentialReviewStatus,
} from "@/lib/api/service-credentials";
import { resolveClubTypeLogoSrc } from "@/lib/clubs/section-logo";
import { useFormatDate } from "@/lib/format-locale";

/** Prefix of every review query: invalidating it refreshes list, counts and detail. */
export const SERVICE_CREDENTIALS_KEY = ["service-credentials", "review"] as const;
export const SERVICE_CREDENTIALS_LIST_KEY = [...SERVICE_CREDENTIALS_KEY, "list"] as const;
export const serviceCredentialDetailKey = (id: string) =>
  [...SERVICE_CREDENTIALS_KEY, "detail", id] as const;

const STATUS_INTENT: Record<ServiceCredentialReviewStatus, StatusIntent> = {
  PENDING_REVIEW: "warning",
  APPROVED: "success",
  REJECTED: "destructive",
};

export function ServiceCredentialStatusBadge({
  status,
}: {
  status: ServiceCredentialReviewStatus;
}) {
  const t = useTranslations("service_credentials.status");
  return <StatusBadge intent={STATUS_INTENT[status]} label={t(status)} size="sm" />;
}

/** Translated role slug; unknown slugs (a newer API) show as-is. */
export function useRoleLabel() {
  const t = useTranslations("service_credentials.roles");
  return (slug: string | null | undefined): string => {
    if (!slug) return "—";
    if (t.has(slug as Parameters<typeof t.has>[0])) return t(slug as Parameters<typeof t>[0]);
    // Unknown slug (a newer API): readable, never the raw kebab-case.
    const readable = slug.replace(/[-_]+/g, " ").trim();
    return readable.charAt(0).toUpperCase() + readable.slice(1);
  };
}

const SECTION_SLUGS = ["aventureros", "conquistadores", "guias-mayores"] as const;
type SectionSlug = (typeof SECTION_SLUGS)[number];

/** Translated name of a section type slug; unknown slugs show as-is. */
export function useSectionName() {
  const t = useTranslations("service_credentials.sections");
  return (slug: string | null | undefined): string | null => {
    if (!slug) return null;
    return (SECTION_SLUGS as readonly string[]).includes(slug) ? t(slug as SectionSlug) : slug;
  };
}

/**
 * Logo of the section type of the club that shows, in its own column; the
 * name lives in a tooltip and is the accessible name. Keeps the image shape.
 */
export function SectionMark({ type, size = 20 }: { type: string | null | undefined; size?: number }) {
  const sectionName = useSectionName();
  const name = sectionName(type);
  const src = type ? resolveClubTypeLogoSrc({ slug: type }) : null;
  if (!name || !src) return <span className="text-muted-foreground">—</span>;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          role="img"
          aria-label={name}
          tabIndex={0}
          data-testid="section-mark"
          className="inline-flex cursor-default items-center justify-center rounded-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          style={{ height: size, minWidth: Math.round(size * 1.2) }}
        >
          <Image
            src={src}
            alt=""
            aria-hidden="true"
            width={size}
            height={size}
            className="object-contain"
            style={{ height: size, width: "auto" }}
          />
        </span>
      </TooltipTrigger>
      <TooltipContent>{name}</TooltipContent>
    </Tooltip>
  );
}

/**
 * Short date for rows and sentences: «5 dic», with the year only when it is not
 * the current one. Calendar dates are formatted without a local offset.
 */
export function useShortDate() {
  const formatDate = useFormatDate();
  return (value: string | null | undefined, now: Date = new Date()): string => {
    if (!value) return "—";
    const year = new Date(value).getUTCFullYear();
    const sameYear = year === now.getFullYear();
    return formatDate(value, sameYear ? { day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric" });
  };
}

export type ServiceCredentialErrorKind = "notFound" | "notPending" | "other";

/** What the screen must do after a failed review call. */
export function classifyServiceCredentialError(error: unknown): ServiceCredentialErrorKind {
  const code = getServiceCredentialErrorCode(error);
  if (code === "SERVICE_CREDENTIAL_NOT_FOUND") return "notFound";
  if (code === "SERVICE_CREDENTIAL_NOT_PENDING") return "notPending";
  if (!code && error instanceof ApiError) {
    if (error.status === 404) return "notFound";
    if (error.status === 409) return "notPending";
  }
  return "other";
}

export function useServiceCredentialErrorMessage() {
  const t = useTranslations("service_credentials.errors");
  return (error: unknown): string => {
    switch (getServiceCredentialErrorCode(error)) {
      case "SERVICE_CREDENTIAL_NOT_FOUND":
        return t("notFound");
      case "SERVICE_CREDENTIAL_NOT_PENDING":
        return t("notPending");
      case "SERVICE_CREDENTIAL_SELF_REVIEW":
        return t("selfReview");
      case "SERVICE_CREDENTIAL_DATE_INVALID":
        return t("dateInvalid");
      default:
        break;
    }
    if (error instanceof ApiError) {
      if (error.status === 404) return t("notFound");
      if (error.status === 409) return t("notPending");
      if (error.status === 401 || error.status === 403) return t("forbidden");
    }
    return t("generic");
  };
}

/** Today as YYYY-MM-DD in the browser's local calendar. */
export function todayIsoDate(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
