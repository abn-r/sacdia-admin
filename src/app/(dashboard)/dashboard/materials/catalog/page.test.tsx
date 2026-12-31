import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

const mockList = vi.fn();
const mockCollection = vi.fn();

function translator(ns?: string) {
  const t = (key: string, values?: Record<string, unknown>) =>
    `${ns ? `${ns}.` : ""}${key}${values && Object.keys(values).length ? `|${JSON.stringify(values)}` : ""}`;
  t.rich = (key: string) => `${ns ? `${ns}.` : ""}${key}`;
  return t;
}

vi.mock("next-intl", () => ({
  useTranslations: translator,
  useFormatter: () => ({ list: (l: string[]) => l.join(", ") }),
}));
vi.mock("next-intl/server", () => ({ getTranslations: async (ns?: string) => translator(ns) }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn(), push: vi.fn() }),
  usePathname: () => "/dashboard/materials/catalog",
  useSearchParams: () => new URLSearchParams(""),
}));
vi.mock("@/lib/auth/session", () => ({ requireAdminUser: async () => ({ id: "u-1" }) }));
vi.mock("@/lib/auth/screen-catalog", () => ({ canViewScreen: () => true }));
vi.mock("@/components/shared/url-tabs", () => ({ UrlTabs: () => <div data-testid="tabs" /> }));
vi.mock("@/components/shared/page-header", () => ({
  PageHeader: ({ title, description, actions }: { title: string; description?: React.ReactNode; actions?: React.ReactNode }) => (
    <header>
      <h1>{title}</h1>
      <div data-testid="finding">{description}</div>
      {actions}
    </header>
  ),
}));
vi.mock("@/lib/api/materials", () => ({
  listInventoryV2: (...a: unknown[]) => mockList(...a),
  listCategoriesAdminV2: vi.fn(async () => []),
  listCollection: (...a: unknown[]) => mockCollection(...a),
  adjustStock: vi.fn(),
  deleteProduct: vi.fn(),
  updateProduct: vi.fn(),
}));

import CatalogPage from "./page";

const T = "materials.catalog";

function list(viewer: { can_operate: boolean; multi_field: boolean }) {
  return {
    data: [],
    total: 0,
    page: 1,
    pageSize: 100,
    counts: { total: 0, agotados: 0, pocas: 0, by_category: [] },
    viewer,
  };
}

const FIELDS = [
  { local_field: { local_field_id: 3, name: "Campo Orión" }, viewer: { can_configure: false } },
  { local_field: { local_field_id: 4, name: "Campo Norte" }, viewer: { can_configure: false } },
];

beforeEach(() => {
  vi.clearAllMocks();
  mockCollection.mockResolvedValue(FIELDS);
});
afterEach(() => cleanup());

describe("CatalogPage", () => {
  it("a multi-field reader with no field sees only «Elige un campo»", async () => {
    mockList.mockResolvedValue(list({ can_operate: false, multi_field: true }));
    render(await CatalogPage({ searchParams: Promise.resolve({}) }));
    expect(screen.getAllByText(`${T}.finding.chooseField`).length).toBeGreaterThan(0);
    expect(screen.getByText(`${T}.empty.chooseField`)).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: `${T}.filters.field` })).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /newProduct/ })).not.toBeInTheDocument();
  });

  it("operators get «Nuevo producto»; readers never do", async () => {
    mockList.mockResolvedValue(list({ can_operate: true, multi_field: false }));
    render(await CatalogPage({ searchParams: Promise.resolve({}) }));
    expect(screen.getByRole("link", { name: `${T}.newProduct` })).toHaveAttribute(
      "href",
      "/dashboard/materials/catalog/new",
    );
    cleanup();
    mockList.mockResolvedValue(list({ can_operate: false, multi_field: false }));
    render(await CatalogPage({ searchParams: Promise.resolve({}) }));
    expect(screen.queryByRole("link", { name: `${T}.newProduct` })).not.toBeInTheDocument();
    expect(screen.getByText(`${T}.notes.readOnly`)).toBeInTheDocument();
  });

  it("asks C1 for the chosen field in catalog order", async () => {
    mockList.mockResolvedValue(list({ can_operate: false, multi_field: true }));
    render(await CatalogPage({ searchParams: Promise.resolve({ field: "4" }) }));
    expect(mockList).toHaveBeenCalledWith(expect.objectContaining({ sort: "catalog", local_field_id: 4 }));
    expect(screen.queryByText(`${T}.empty.chooseField`)).not.toBeInTheDocument();
  });
});
