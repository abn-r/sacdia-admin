import { vi } from "vitest";

/**
 * jsdom has no layout: gives every `role="tablist"` a fixed width and lays its
 * children out side by side at `tabWidth` plus `gap`, with a working
 * `scrollLeft`. Returns the function that puts jsdom back.
 */
export function mockTabRowLayout({ listWidth = 200, tabWidth = 120, gap = 2 } = {}) {
  const scrollLeft = new WeakMap<Element, number>();
  const restore: Array<() => void> = [];
  const isList = (el: Element) => el.getAttribute("role") === "tablist";
  const rowWidth = (list: Element) => list.children.length * (tabWidth + gap) - gap;
  const define = (name: "clientWidth" | "scrollWidth" | "scrollLeft", descriptor: PropertyDescriptor) => {
    const original = Object.getOwnPropertyDescriptor(Element.prototype, name);
    Object.defineProperty(HTMLElement.prototype, name, { configurable: true, ...descriptor });
    restore.push(() => {
      delete (HTMLElement.prototype as unknown as Record<string, unknown>)[name];
      if (original) Object.defineProperty(Element.prototype, name, original);
    });
  };

  define("clientWidth", { get(this: Element) { return isList(this) ? listWidth : tabWidth; } });
  define("scrollWidth", { get(this: Element) { return isList(this) ? rowWidth(this) : tabWidth; } });
  define("scrollLeft", {
    get(this: Element) { return scrollLeft.get(this) ?? 0; },
    set(this: Element, value: number) { scrollLeft.set(this, value); },
  });
  const rect = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect");
  rect.mockImplementation(function (this: HTMLElement) {
    const list = this.closest('[role="tablist"]');
    const left =
      isList(this) || !list ? 0 : [...list.children].indexOf(this) * (tabWidth + gap) - (scrollLeft.get(list) ?? 0);
    return DOMRect.fromRect({ x: left, y: 0, width: isList(this) ? listWidth : tabWidth, height: 36 });
  });
  restore.push(() => rect.mockRestore());

  return () => {
    while (restore.length) restore.pop()?.();
  };
}
