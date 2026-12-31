import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";

vi.mock("next-intl", () => {
  const translator = (ns?: string) => {
    const t = (key: string, values?: Record<string, unknown>) =>
      `${ns ? `${ns}.` : ""}${key}${values && Object.keys(values).length ? `|${JSON.stringify(values)}` : ""}`;
    t.rich = (key: string) => `${ns ? `${ns}.` : ""}${key}`;
    return t;
  };
  return {
    useTranslations: translator,
    useFormatter: () => ({ list: (l: string[]) => l.join(", ") }),
  };
});

import type { MaterialCategoryAdminV2 } from "@/lib/types/materials";
import { CategoriesTab } from "./categories-tab";

const T = "materials.catalog";

function category(overrides: Partial<MaterialCategoryAdminV2> = {}): MaterialCategoryAdminV2 {
  return {
    id: "c-1",
    slug: "uniformes",
    label: "Uniformes",
    icon: null,
    sort_order: 1,
    active: true,
    product_count: 4,
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
    used_by: [{ local_field_id: 3, name: "Campo Orión" }],
    can_edit: true,
    ...overrides,
  };
}

const CATEGORIES = [
  category(),
  category({
    id: "c-2",
    slug: "insignias",
    label: "Insignias",
    used_by: [
      { local_field_id: 3, name: "Campo Orión" },
      { local_field_id: 4, name: "Campo Norte" },
    ],
    can_edit: false,
  }),
  category({ id: "c-3", slug: "libros", label: "Libros", used_by: [], product_count: 0, active: false }),
];

afterEach(() => cleanup());

describe("CategoriesTab", () => {
  it("names the fields that use each category and offers «Editar» only when can_edit", () => {
    render(<CategoriesTab categories={CATEGORIES} canOperate loadFailure={null} />);
    const table = screen.getAllByRole("table")[0]!;
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows[0]).toHaveTextContent("Campo Orión");
    expect(within(rows[0]!).getByRole("link", { name: `${T}.categories.editLabel|{"label":"Uniformes"}` })).toHaveAttribute(
      "href",
      "/dashboard/materials/catalog/categories/c-1/edit",
    );
    expect(rows[1]).toHaveTextContent("Campo Orión, Campo Norte");
    expect(within(rows[1]!).queryByRole("link")).not.toBeInTheDocument();
    expect(rows[1]).toHaveTextContent(`${T}.categories.locked`);
    expect(rows[2]).toHaveTextContent(`${T}.categories.nobody`);
    expect(rows[2]).toHaveTextContent(`${T}.categories.inactive`);
    expect(screen.getByText(`${T}.categories.footer`)).toBeInTheDocument();
  });

  it("supervisors read it: no action column, no edit link, read-only note", () => {
    render(<CategoriesTab categories={CATEGORIES} canOperate={false} loadFailure={null} />);
    const table = screen.getAllByRole("table")[0]!;
    expect(within(table).queryByText(`${T}.categories.action`)).not.toBeInTheDocument();
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    expect(screen.getByText(`${T}.notes.readOnly`)).toBeInTheDocument();
    expect(screen.queryByText(`${T}.categories.footer`)).not.toBeInTheDocument();
  });

  it("shows the empty text when there are no categories", () => {
    render(<CategoriesTab categories={[]} canOperate loadFailure={null} />);
    expect(screen.getAllByText(`${T}.categories.empty`).length).toBeGreaterThan(0);
  });
});
