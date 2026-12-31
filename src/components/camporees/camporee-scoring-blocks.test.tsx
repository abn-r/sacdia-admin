import React from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

import messages from "../../../messages/es.json";
import type { BackendCamporeeEvent } from "@/lib/api/camporee-events";
import { ProgressBlock } from "./camporee-scoring-blocks";

afterEach(cleanup);

describe("ProgressBlock", () => {
  it("states the day and hour of an event that has not started", () => {
    const event = {
      camporee_event_id: 1,
      title: "Marcha",
      scoring_enabled: true,
      day_number: 2,
      starts_at: "09:00",
    } as unknown as BackendCamporeeEvent;

    render(
      <NextIntlClientProvider locale="es" messages={messages}>
        <ProgressBlock
          events={[event]}
          targetsByEvent={{}}
          startDate="2026-05-01T00:00:00.000Z"
          phase="preparation"
          canRegister={false}
          onRegister={() => {}}
        />
      </NextIntlClientProvider>,
    );

    expect(screen.getByText(/^Empieza el 2 may.*09:00$/)).toBeInTheDocument();
  });
});
