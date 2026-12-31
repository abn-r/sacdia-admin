import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { UserDetailDataTab } from "@/components/users/detail/data-tab";

describe("UserDetailDataTab", () => {
  afterEach(cleanup);

  it("renders each field once across the groups", () => {
    render(
      <UserDetailDataTab
        groups={[
          {
            title: "Datos completos",
            fields: [
              { k: "Nombre", v: "Mateo" },
              { k: "Correo", v: "mateo.herrera@correo.test" },
            ],
          },
          {
            title: "Ubicación",
            fields: [
              { k: "Unión", v: "Unión Valle" },
              { k: "Campo local", v: "Asociación Valle Alto" },
              { k: "Distrito", v: null, muted: true },
            ],
          },
        ]}
      />,
    );
    expect(screen.getAllByText("Unión")).toHaveLength(1);
    expect(screen.getAllByText("Campo local")).toHaveLength(1);
    expect(screen.getByText("Datos completos")).toBeInTheDocument();
    expect(screen.getByText("Ubicación")).toBeInTheDocument();
  });
});
