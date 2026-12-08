"use client";

import { resolveClubTypeLogoSrc } from "@/lib/clubs/section-logo";
import type { CamporeeOrder } from "@/lib/types/camporee-orders";

/**
 * Display names for an order. The orders API resolves them in the same query
 * (`club_name`, `section_name`, `camporee_name`, `issued_by_name`); when one is
 * missing the inbox falls back to the id, never to extra requests.
 */
export interface OrderDirectory {
  clubName: (order: CamporeeOrder) => string;
  sectionName: (order: CamporeeOrder) => string | null;
  sectionLogo: (order: CamporeeOrder) => string | null;
  camporeeName: (order: CamporeeOrder) => string | null;
  issuerName: (order: CamporeeOrder) => string | null;
  /** Names searched by the inbox query (club + person + beneficiaries). */
  searchText: (order: CamporeeOrder) => string;
}

function str(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export function createOrderDirectory(): OrderDirectory {
  return {
    clubName: (order) => str(order.club_name) ?? `Club ${order.club_id}`,
    sectionName: (order) => str(order.section_name),
    sectionLogo: (order) => {
      const name = str(order.section_name);
      return name ? resolveClubTypeLogoSrc({ name }) : null;
    },
    camporeeName: (order) => str(order.camporee_name),
    issuerName: (order) => str(order.issued_by_name),
    searchText: (order) =>
      [
        order.club_name,
        order.section_name,
        order.issued_by_name,
        ...order.lines.map((line) => line.beneficiary_name_snapshot),
      ]
        .filter(Boolean)
        .join(" "),
  };
}

const ORDER_DIRECTORY = createOrderDirectory();

/** Stable across renders: the names live on each order. */
export function useOrderDirectory(): OrderDirectory {
  return ORDER_DIRECTORY;
}
