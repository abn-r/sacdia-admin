import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, describe, expect, it } from "vitest";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useFormSteps } from "./use-form-steps";

let api: FormStepsApi;

type FormStepsApi = ReturnType<typeof useFormSteps>;

// Hands the hook's latest value to the test after each commit, so render stays pure.
function Harness({
  onApi,
  requiredTitle = false,
}: {
  onApi: (next: FormStepsApi) => void;
  requiredTitle?: boolean;
}) {
  const api = useFormSteps(2);
  useEffect(() => {
    onApi(api);
  });
  return (
    <form noValidate>
      <div ref={api.stepRef(0)} hidden={api.step !== 0} data-testid="step-0">
        <input name="title" required={requiredTitle} />
      </div>
      <div ref={api.stepRef(1)} hidden={api.step !== 1} data-testid="step-1">
        <input name="max_points" />
        <button type="button" id="event_type_id">
          type
        </button>
        <input type="hidden" name="mode" />
      </div>
    </form>
  );
}

function renderHarness(requiredTitle = false) {
  render(
    <Harness
      requiredTitle={requiredTitle}
      onApi={(next) => {
        api = next;
      }}
    />,
  );
}

async function flushFrame() {
  await act(async () => {
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
  });
}

describe("useFormSteps.goToField", () => {
  afterEach(cleanup);

  it("switches to the step holding the field and focuses it", async () => {
    renderHarness();
    expect(api.step).toBe(0);

    let found = false;
    act(() => {
      found = api.goToField("max_points");
    });
    await flushFrame();

    expect(found).toBe(true);
    expect(api.step).toBe(1);
    expect(api.direction).toBe("forward");
    expect(document.activeElement).toBe(document.querySelector('[name="max_points"]'));
  });

  it("falls back to the element id", async () => {
    renderHarness();
    act(() => {
      api.goToField("event_type_id");
    });
    await flushFrame();

    expect(api.step).toBe(1);
    expect(document.activeElement).toBe(document.getElementById("event_type_id"));
  });

  it("focuses a visible sibling for hidden inputs", async () => {
    renderHarness();
    act(() => {
      api.goToField("mode");
    });
    await flushFrame();

    expect(api.step).toBe(1);
    expect(screen.getByTestId("step-1")).toContainElement(document.activeElement as HTMLElement);
  });

  it("returns false and keeps the step for unknown fields", () => {
    renderHarness();
    let found = true;
    act(() => {
      found = api.goToField("nope");
    });
    expect(found).toBe(false);
    expect(api.step).toBe(0);
  });
});

describe("useFormSteps.goNext", () => {
  afterEach(cleanup);

  it("marks the missing field and unmarks it once it is edited", () => {
    renderHarness(true);
    act(() => {
      api.goNext();
    });
    const title = document.querySelector<HTMLInputElement>('[name="title"]')!;
    expect(title).toHaveAttribute("aria-invalid", "true");

    act(() => {
      fireEvent.input(title, { target: { value: "a" } });
    });
    expect(title).not.toHaveAttribute("aria-invalid");
  });

  it("stops at a required select with nothing chosen and marks it", () => {
    let steps: FormStepsApi;
    function SelectHarness() {
      const value = useFormSteps(2);
      useEffect(() => {
        steps = value;
      });
      return (
        <form noValidate>
          <div ref={value.stepRef(0)}>
            <Select required value="">
              <SelectTrigger>
                <SelectValue placeholder="Elige" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">Uno</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div ref={value.stepRef(1)} />
        </form>
      );
    }
    render(<SelectHarness />);

    act(() => {
      steps.goNext();
    });

    expect(steps!.step).toBe(0);
    expect(screen.getByRole("combobox")).toHaveAttribute("aria-invalid", "true");
  });
});
