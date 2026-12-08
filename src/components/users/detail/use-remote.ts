"use client";

import { useCallback, useEffect, useState } from "react";

export type RemoteState<T> =
  | { kind: "loading" }
  | { kind: "ready"; value: T }
  | { kind: "error" };

/**
 * Loads one value for a user and lets the caller reload it. `fetcher` must be a
 * stable function (a module-level API helper), not an inline closure. The
 * loading state is derived from the request counter, so no state is set
 * synchronously inside the effect.
 */
export function useRemote<T>(
  userId: string,
  fetcher: (userId: string) => Promise<T>,
): { state: RemoteState<T>; reload: () => void } {
  const [tick, setTick] = useState(0);
  const [result, setResult] = useState<
    { tick: number; userId: string; value: T } | { tick: number; userId: string; failed: true } | null
  >(null);

  useEffect(() => {
    let cancelled = false;
    fetcher(userId).then(
      (value) => {
        if (!cancelled) setResult({ tick, userId, value });
      },
      () => {
        if (!cancelled) setResult({ tick, userId, failed: true });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [fetcher, tick, userId]);

  const reload = useCallback(() => setTick((current) => current + 1), []);

  let state: RemoteState<T> = { kind: "loading" };
  if (result && result.tick === tick && result.userId === userId) {
    state = "failed" in result ? { kind: "error" } : { kind: "ready", value: result.value };
  }
  return { state, reload };
}
