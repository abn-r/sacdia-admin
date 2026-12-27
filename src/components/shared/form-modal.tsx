"use client";

import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowLeft, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/page-header";
import { backAndRefresh } from "@/lib/navigation-back-and-refresh";
import { cn } from "@/lib/utils";

/** Matches the dialog exit duration so the route pops after the close animation. */
const EXIT_MS = 150;

type FormModalContextValue = {
  /** True when the form renders inside an intercepted-route modal. */
  inModal: boolean;
  /** Leave the form: pops the modal route, or navigates to `fallbackHref` on a full page. */
  close: () => void;
  /** Leave the form after a successful save and refresh the list behind it. */
  complete: () => void;
};

const FormModalContext = createContext<FormModalContextValue | null>(null);

/**
 * Form-side hook. Forms call `close()` on cancel and `complete()` on success so
 * the same component works as an intercepted modal and as a full page.
 */
export function useFormModal(fallbackHref: string): FormModalContextValue {
  const ctx = useContext(FormModalContext);
  const router = useRouter();
  return useMemo(
    () =>
      ctx ?? {
        inModal: false,
        close: () => router.push(fallbackHref),
        complete: () => {
          router.push(fallbackHref);
          router.refresh();
        },
      },
    [ctx, router, fallbackHref],
  );
}

type FrameProps = {
  title: string;
  description?: string;
  children: ReactNode;
};

/**
 * Renders a create/edit form in a dialog over its list.
 * - Intercepted route (client navigation): closing plays the exit animation, then `router.back()`.
 * - Direct load / refresh: the page renders the list underneath and passes `dismissHref`,
 *   so closing replaces the URL with the list instead of leaving the app.
 */
export function RouteFormModal({
  title,
  description,
  children,
  className,
  dismissHref,
}: FrameProps & { className?: string; dismissHref?: string }) {
  const router = useRouter();
  const t = useTranslations("shared.formModal");
  const [open, setOpen] = useState(true);

  const leave = useCallback(() => {
    if (dismissHref) {
      router.replace(dismissHref);
    } else {
      router.back();
    }
  }, [router, dismissHref]);

  const close = useCallback(() => {
    setOpen(false);
    window.setTimeout(leave, EXIT_MS);
  }, [leave]);

  const complete = useCallback(() => {
    setOpen(false);
    window.setTimeout(() => {
      if (dismissHref) {
        router.replace(dismissHref);
        router.refresh();
      } else {
        backAndRefresh(router);
      }
    }, EXIT_MS);
  }, [router, dismissHref]);

  const value = useMemo(() => ({ inModal: true, close, complete }), [close, complete]);

  // Escape, a click outside or the X are easy to hit by accident: once something
  // was typed, they ask first. The form's own Cancel button stays direct.
  const dirty = useRef(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const markDirty = useCallback(() => {
    dirty.current = true;
  }, []);
  const dismiss = useCallback(() => {
    if (dirty.current) setConfirmDiscard(true);
    else close();
  }, [close]);

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? setOpen(true) : dismiss())}>
      <DialogContent
        onInput={markDirty}
        onChange={markDirty}
        showCloseButton={false}
        // Land focus on the dialog itself, not the close button (a focus ring on
        // open reads as an error) nor the first field (opens the phone keyboard).
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          (event.currentTarget as HTMLElement | null)?.focus();
        }}
        className={cn(
          "flex max-h-[min(90dvh,860px)] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl",
          // Phones: a bottom sheet (full width, thumb-reachable actions) that slides up.
          "max-sm:top-auto max-sm:bottom-0 max-sm:left-0 max-sm:max-h-[92dvh] max-sm:max-w-full max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-b-none",
          "max-sm:data-open:zoom-in-100 max-sm:data-open:slide-in-from-bottom-full max-sm:data-closed:zoom-out-100 max-sm:data-closed:slide-out-to-bottom-full max-sm:data-open:duration-300 max-sm:[animation-timing-function:var(--ease-drawer)]",
          className,
        )}
      >
        <header className="flex items-start justify-between gap-4 px-6 pt-5 pb-4">
          <div className="min-w-0 space-y-1">
            <DialogTitle className="text-lg font-semibold tracking-tight">{title}</DialogTitle>
            {description ? <DialogDescription>{description}</DialogDescription> : null}
          </div>
          <Button variant="outline" size="icon-sm" onClick={dismiss} aria-label={t("close")}>
            <X />
          </Button>
        </header>
        <FormModalContext.Provider value={value}>{children}</FormModalContext.Provider>
      </DialogContent>
      <AlertDialog open={confirmDiscard} onOpenChange={setConfirmDiscard}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("discardTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("discardText")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("discardKeep")}</AlertDialogCancel>
            <AlertDialogAction onClick={close}>{t("discardConfirm")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  );
}

/**
 * Full-page frame for a create/edit form: the page itself is the form (header
 * with a way back, card with the form) instead of a modal over another page.
 *
 * Use it for routes that are opened by URL (bookmark, refresh, shared link):
 * it renders the form on its own, with nothing underneath to load or fail, and
 * `useFormModal` inside resolves to plain navigation to `backHref`.
 */
export function FormPageFrame({
  title,
  description,
  backHref,
  backLabel,
  children,
}: FrameProps & { backHref: string; backLabel: string }) {
  const router = useRouter();

  const value = useMemo(
    () => ({
      inModal: false,
      close: () => router.push(backHref),
      complete: () => {
        router.push(backHref);
        router.refresh();
      },
    }),
    [router, backHref],
  );

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4">
      <div className="space-y-2">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href={backHref}>
            <ArrowLeft aria-hidden="true" />
            {backLabel}
          </Link>
        </Button>
        <PageHeader title={title} description={description} />
      </div>
      <FormModalContext.Provider value={value}>
        <div className="flex flex-col overflow-hidden rounded-xl border bg-card shadow-card">
          {children}
        </div>
      </FormModalContext.Provider>
    </div>
  );
}

/**
 * Text-only stepline under the header: "Paso 2 de 3 · Título" plus a muted
 * "· Siguiente: X". `current` is 0-based (index into `steps`). No bar, dots or
 * timeline; navigation stays in the footer.
 */
export function FormModalSteps({ steps, current }: { steps: string[]; current: number }) {
  const t = useTranslations("shared.kit.steps");
  const index = Math.min(Math.max(current, 0), Math.max(steps.length - 1, 0));
  const title = steps[index] ?? "";
  const next = steps[index + 1];
  return (
    <p
      data-slot="form-modal-steps"
      aria-live="polite"
      className="border-y bg-muted/50 px-6 py-3 text-sm"
    >
      <span className="font-medium text-foreground">
        {t("stepline", { current: index + 1, total: steps.length, title })}
      </span>
      {next ? (
        <span className="text-muted-foreground"> · {t("next", { title: next })}</span>
      ) : null}
    </p>
  );
}

/**
 * Scrollable form body. Pass `stepKey` + `direction` so a step change slides in
 * from the side it came from; reduced motion keeps only the fade. The enter
 * animation is replayed in place (no remount), so uncontrolled inputs in
 * hidden steps keep their values for FormData submits.
 */
export function FormModalBody({
  children,
  className,
  stepKey,
  direction = "forward",
}: {
  children: ReactNode;
  className?: string;
  stepKey?: string | number;
  direction?: "forward" | "back";
}) {
  const contentRef = useRef<HTMLDivElement>(null);
  const mounted = useRef(false);

  useLayoutEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    const element = contentRef.current;
    if (!element || typeof element.getAnimations !== "function") return;
    for (const animation of element.getAnimations()) {
      animation.cancel();
      animation.play();
    }
  }, [stepKey, direction]);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t px-6 py-5 [[data-slot=form-modal-steps]+&]:border-t-0">
      <div
        ref={contentRef}
        className={cn(
          stepKey !== undefined &&
            "animate-in fade-in-0 duration-200 [animation-timing-function:var(--ease-out-expo)]",
          stepKey !== undefined &&
            (direction === "back" ? "motion-safe:slide-in-from-left-2" : "motion-safe:slide-in-from-right-2"),
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}

/** Sticky footer: optional "Step X of Y" on the left, actions on the right. */
export function FormModalFooter({
  children,
  step,
  total,
  hint,
}: {
  children: ReactNode;
  step?: number;
  total?: number;
  /** Text at the left of the footer (e.g. where the change will be saved); wins over the step counter. */
  hint?: ReactNode;
}) {
  const t = useTranslations("shared.formModal");
  return (
    <footer className="flex items-center justify-between gap-4 border-t px-6 py-4 max-sm:pb-[max(1rem,env(safe-area-inset-bottom))]">
      <span className="min-w-0 text-sm text-muted-foreground tabular-nums">
        {hint ??
          (step !== undefined && total !== undefined && total > 1
            ? t("stepOf", { current: step + 1, total })
            : null)}
      </span>
      <div className="flex items-center gap-2">{children}</div>
    </footer>
  );
}
