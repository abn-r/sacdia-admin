import React, { useActionState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { keepValuesOnSubmit } from "./keep-values-on-submit";

afterEach(cleanup);

function Harness() {
  const [state, action] = useActionState(
    async (_: string, data: FormData) => `server rejected ${String(data.get("email"))}`,
    "",
  );
  return (
    <form action={action} onSubmit={keepValuesOnSubmit(action)}>
      <input aria-label="email" name="email" />
      <button type="submit">send</button>
      <p>{state}</p>
    </form>
  );
}

describe("keepValuesOnSubmit", () => {
  it("runs the action with the form data and keeps what was typed after a server error", async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.type(screen.getByLabelText("email"), "ana@example.com");
    await user.click(screen.getByRole("button", { name: "send" }));

    expect(await screen.findByText("server rejected ana@example.com")).toBeInTheDocument();
    expect(screen.getByLabelText("email")).toHaveValue("ana@example.com");
  });
});
