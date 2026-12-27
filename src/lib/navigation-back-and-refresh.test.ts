import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { backAndRefresh } from "./navigation-back-and-refresh";

describe("backAndRefresh", () => {
  const router = { back: vi.fn(), refresh: vi.fn() };

  beforeEach(() => {
    vi.useFakeTimers();
    router.back.mockReset();
    router.refresh.mockReset();
  });
  afterEach(() => vi.useRealTimers());

  it("refreshes only once the browser is back on the list", () => {
    backAndRefresh(router);
    expect(router.back).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(100);
    expect(router.refresh).not.toHaveBeenCalled();

    window.dispatchEvent(new PopStateEvent("popstate"));
    vi.advanceTimersByTime(0);
    expect(router.refresh).toHaveBeenCalledTimes(1);

    window.dispatchEvent(new PopStateEvent("popstate"));
    vi.advanceTimersByTime(5000);
    expect(router.refresh).toHaveBeenCalledTimes(1);
  });

  it("still refreshes when no step back is reported", () => {
    backAndRefresh(router);
    vi.advanceTimersByTime(1000);
    expect(router.refresh).toHaveBeenCalledTimes(1);
  });
});
