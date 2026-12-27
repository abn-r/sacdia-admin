import type { useRouter } from "next/navigation";

type Router = Pick<ReturnType<typeof useRouter>, "back" | "refresh">;

/** Refresh anyway if the browser never reports the step back. */
const POP_TIMEOUT_MS = 1000;

/**
 * Leaves an intercepted-route form and refreshes the list behind it, in that order.
 * `router.back()` only starts the step: a `refresh()` in the same tick still runs on
 * the form's URL, no longer matches the list, and Next reloads the empty form.
 */
export function backAndRefresh(router: Router) {
  let done = false;
  const refresh = () => {
    if (done) return;
    done = true;
    window.removeEventListener("popstate", onPop);
    window.clearTimeout(fallback);
    router.refresh();
  };
  // After Next's own popstate handler has restored the list.
  const onPop = () => window.setTimeout(refresh, 0);
  const fallback = window.setTimeout(refresh, POP_TIMEOUT_MS);
  window.addEventListener("popstate", onPop);
  router.back();
}
