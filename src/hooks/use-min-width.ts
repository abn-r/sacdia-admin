import * as React from "react";

/** True while the viewport is at least `width` px wide; false on the server and the first paint. */
export function useMinWidth(width: number): boolean {
  const query = `(min-width: ${width}px)`;
  return React.useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
