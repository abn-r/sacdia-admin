// Fictional data for the Materiales tests (Mateo Herrera, Club Orión).
import type { ComprobanteV2, MaterialOrderCounts, OrdenLineV2, OrdenSummaryV2, OrdenV2 } from "@/lib/types/materials";

export const ORDER_ID = "0b6f8a52-3c1d-4e7a-9f20-6d1e2a4b8c90";
export const NOW = Date.parse("2026-12-12T18:00:00.000Z");
export const daysAgo = (days: number) => new Date(NOW - days * 86_400_000 - 3_600_000).toISOString();

export function line(overrides: Partial<OrdenLineV2> = {}): OrdenLineV2 {
  return {
    id: "line-1",
    order_id: ORDER_ID,
    product_id: "prod-panoleta",
    variant_option_id: null,
    qty: 4,
    qty_disponible: null,
    disponibilidad: "pendiente",
    price_centavos: 12_000,
    line_total_centavos: 48_000,
    product: { id: "prod-panoleta", sku: "UNI-PAN-01", title: "Pañoleta de Conquistadores", category_label: "Uniforme" },
    variant_option: null,
    stock_today: 10,
    ...overrides,
  } as OrdenLineV2;
}

export function order(overrides: Partial<OrdenV2> = {}): OrdenV2 {
  return {
    id: ORDER_ID,
    folio_referencia: "SOL20260011",
    estado: "en_revision",
    stage: "review",
    step_since: daysAgo(2),
    refund_done_at: null,
    club_section_id: 31,
    created_by: "user-mateo",
    approved_by: null,
    validated_by: null,
    delivered_by: null,
    cancelled_by: null,
    subtotal_centavos: 48_000,
    envio_centavos: 0,
    total_centavos: 48_000,
    entrega: "recoger",
    notas: null,
    cancel_reason: null,
    refund_pending: false,
    bank_name: null,
    bank_account_clabe: null,
    account_holder: null,
    pickup_address: "Av. Juárez 120, Centro",
    created_at: daysAgo(2),
    approved_at: null,
    paid_at: null,
    delivered_at: null,
    cancelled_at: null,
    director: { nombre: "Mateo Herrera", club: "Club Orión", user_id: "user-mateo" },
    club: { club_id: 7, name: "Club Orión" },
    section: { club_section_id: 31, club_type_id: 2, club_type_name: "Conquistadores" },
    local_field: { local_field_id: 3, name: "Campo Valle Central", abbreviation: "CVC" },
    lines: [line()],
    actors: {
      created: { user_id: "user-mateo", name: "Mateo Herrera" },
      approved: null,
      validated: null,
      delivered: null,
      cancelled: null,
      refund_done: null,
    },
    collection_preview: {
      account: { bank_name: "Banco Norte", account_holder: "Campo Valle Central A.C.", clabe: "021180065432109876", source: "field" },
      pickup_address: "Av. Juárez 120, Centro",
    },
    viewer: { can_operate: true, operator_field_name: "Campo Valle Central" },
    ...overrides,
  } as OrdenV2;
}

export function receipt(overrides: Partial<ComprobanteV2> = {}): ComprobanteV2 {
  return {
    id: "rec-1",
    status: "pendiente",
    file_name: "transferencia.jpg",
    mime_type: "image/jpeg",
    size_bytes: 240_000,
    monto_centavos: 48_000,
    ref_bancaria_declarada: "REF7781",
    fecha_pago: daysAgo(1),
    signed_url: "https://r2.example/transferencia.jpg",
    uploaded_by: "user-mateo",
    uploaded_by_name: "Mateo Herrera",
    validated_by: null,
    validated_by_name: null,
    reject_reason: null,
    created_at: daysAgo(1),
    validated_at: null,
    ...overrides,
  };
}

export function summary(overrides: Partial<OrdenSummaryV2> = {}): OrdenSummaryV2 {
  return {
    id: ORDER_ID,
    folio_referencia: "SOL20260011",
    estado: "en_revision",
    entrega: "recoger",
    subtotal_centavos: 48_000,
    envio_centavos: 0,
    total_centavos: 48_000,
    refund_pending: false,
    created_at: daysAgo(2),
    director: { nombre: "Mateo Herrera", club: "Club Orión" },
    stage: "review",
    step_since: daysAgo(2),
    local_field: { local_field_id: 3, name: "Campo Valle Central", abbreviation: "CVC" },
    club: { club_id: 7, name: "Club Orión" },
    section: { club_section_id: 31, club_type_id: 2, club_type_name: "Conquistadores" },
    lines_count: 3,
    unresolved_lines: 1,
    pieces: 9,
    receipts: { pending: 0, rejected: 0 },
    approved_at: null,
    paid_at: null,
    delivered_at: null,
    cancelled_at: null,
    cancel_reason: null,
    refund_done_at: null,
    paid_centavos: null,
    ...overrides,
  } as OrdenSummaryV2;
}

export function counts(overrides: Partial<MaterialOrderCounts> = {}, viewer: Partial<MaterialOrderCounts["viewer"]> = {}): MaterialOrderCounts {
  return {
    viewer: {
      mode: "operate",
      scope: { level: "local_field", id: 3 },
      can_operate: true,
      multi_field: false,
      fields: [{ local_field_id: 3, name: "Campo Valle Central", has_account: true }],
      ...viewer,
    },
    todo: { total: 4, review: 2, receipt: 1, deliver: 1, late: 1, oldest: { order_id: ORDER_ID, stage: "review", step_since: daysAgo(8) } },
    waiting: 2,
    refunds: 1,
    closed: 12,
    ...overrides,
  } as MaterialOrderCounts;
}
