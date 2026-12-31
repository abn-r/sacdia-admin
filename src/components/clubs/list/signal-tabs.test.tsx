import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { SignalTabs, type SignalTab } from "@/components/clubs/list/signal-tabs";
import { mockTabRowLayout } from "@/hooks/testing/mock-tab-row-layout";
import { CLUB_SIGNAL_KEYS, type ClubSignalKey } from "@/lib/api/clubs";

const tabs: SignalTab[] = CLUB_SIGNAL_KEYS.map((value, index) => ({ value, label: value, count: index }));

function Harness({ initial }: { initial: ClubSignalKey }) {
  const [active, setActive] = useState<ClubSignalKey>(initial);
  return <SignalTabs tabs={tabs} active={active} onSelect={setActive} ariaLabel="Pendientes" panelId="clubs-panel" />;
}

// Seven 120px tabs with no gap in a 200px row: 840px of tabs.
describe("SignalTabs on a row wider than its container", () => {
  let restore: () => void;
  beforeEach(() => {
    restore = mockTabRowLayout({ listWidth: 200, tabWidth: 120, gap: 0 });
  });
  afterEach(() => {
    cleanup();
    restore();
  });

  it("fades the clipped end so the hidden tabs read as more", () => {
    render(<Harness initial="all" />);
    const list = screen.getByRole("tablist");
    expect(list).toHaveAttribute("data-overflow-end");
    expect(list).not.toHaveAttribute("data-overflow-start");
    expect(list.style.maskImage).toContain("linear-gradient");
    expect(list.scrollLeft).toBe(0);
  });

  it("scrolls the active tab clear of the faded edge", () => {
    render(<Harness initial="late_report" />);
    // The last tab spans 720–840px; it must end 24px before the 200px edge.
    expect(screen.getByRole("tablist").scrollLeft).toBe(840 + 24 - 200);
  });

  it("follows the keyboard through the hidden tabs and back", () => {
    render(<Harness initial="all" />);
    const list = screen.getByRole("tablist");
    fireEvent.keyDown(screen.getByRole("tab", { name: /^all/ }), { key: "End" });
    expect(screen.getByRole("tab", { name: /^late_report/ })).toHaveAttribute("aria-selected", "true");
    expect(list.scrollLeft).toBe(840 + 24 - 200);
    // jsdom fires no scroll event when scrollLeft is set.
    fireEvent.scroll(list);
    expect(list).toHaveAttribute("data-overflow-start");

    fireEvent.keyDown(screen.getByRole("tab", { name: /^late_report/ }), { key: "Home" });
    expect(list.scrollLeft).toBe(0);
  });
});
