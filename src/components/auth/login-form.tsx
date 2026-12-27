"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { Eye, EyeOff, AlertCircle, ArrowRight, Clock } from "lucide-react";
import { useTranslations } from "next-intl";
import { loginAction } from "@/lib/auth/actions";
import { ACCESS_LOGO_SRC } from "@/components/auth/public-auth-parts";
import type { AuthActionState } from "@/lib/auth/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PAGE_ENTER_CLASSES } from "@/lib/animations";
import { cn } from "@/lib/utils";
import { keepValuesOnSubmit } from "@/lib/forms/keep-values-on-submit";

const initialState: AuthActionState = {};

function SubmitButton() {
  const t = useTranslations("auth.login");
  const { pending } = useFormStatus();
  return (
    <Button
      loading={pending}
      type="submit"
      size="lg"
      className="group w-full gap-2 text-sm font-semibold"
    >
      {pending ? t("submit_loading") : (
        <>
          {t("submit_idle")}
          <ArrowRight className="size-4 transition-transform motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)]:group-hover:translate-x-0.5" />
        </>
      )}
    </Button>
  );
}

type Props = {
  nextParam: string;
  /** The session could not be refreshed because the backend was unreachable. */
  refreshUnavailable?: boolean;
};

export function LoginForm({ nextParam, refreshUnavailable = false }: Props) {
  const t = useTranslations("auth.login");
  const tAccess = useTranslations("admin.access.login");
  const [state, formAction] = useActionState(loginAction, initialState);
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div
      className={cn(
        "w-full max-w-[380px]",
        PAGE_ENTER_CLASSES,
      )}
    >
      {/* Mobile-only brand mark above form */}
      <div className="mb-8 flex items-center gap-3 lg:hidden">
        <Image
          src={ACCESS_LOGO_SRC}
          alt="SACDIA"
          width={40}
          height={40}
          className="size-10 rounded-[10px]"
          priority
        />
        <div className="leading-tight">
          <div className="text-base font-semibold tracking-tight text-foreground">
            SACDIA
          </div>
          <div className="font-mono text-2xs text-muted-foreground">
            {t("brand_subtitle")}
          </div>
        </div>
      </div>

      <h1 className="mb-2 font-heading text-3xl font-semibold leading-[1.1] tracking-tight text-foreground sm:text-3xl">
        {t("welcome_title")}
      </h1>
      <p className="mb-8 text-sm leading-relaxed text-muted-foreground">
        {tAccess("description")}
      </p>

      <form action={formAction} onSubmit={keepValuesOnSubmit(formAction)} className="flex flex-col gap-4">
        <input type="hidden" name="next" value={nextParam} />

        {state.rateLimited && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-destructive/20 bg-destructive/5 px-3.5 py-3 text-sm text-destructive dark:border-destructive/30 dark:bg-destructive/10"
          >
            <Clock className="mt-0.5 size-4 shrink-0" />
            <div>
              <b className="block font-semibold">{tAccess("rateLimitedTitle")}</b>
              <span>{tAccess("rateLimitedBody")}</span>
            </div>
          </div>
        )}

        {state.error && !state.rateLimited && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-destructive/20 bg-destructive/5 px-3.5 py-3 text-sm text-destructive dark:border-destructive/30 dark:bg-destructive/10"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>{state.error}</span>
          </div>
        )}

        {!state.error && !state.rateLimited && refreshUnavailable && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/50 px-3.5 py-3 text-sm text-muted-foreground"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>{t("session_refresh_unavailable")}</span>
          </div>
        )}

        <div className="space-y-1.5">
          <Label
            htmlFor="email"
            className="text-xs font-semibold tracking-tight"
          >
            {t("email_label")}
          </Label>
          <Input
            id="email"
            name="email"
            type="email"
            placeholder={t("email_placeholder")}
            required
            autoComplete="email"
            autoFocus
            className="h-11"
          />
        </div>

        <div className="space-y-1.5">
          <Label
            htmlFor="password"
            className="text-xs font-semibold tracking-tight"
          >
            {t("password_label")}
          </Label>
          <div className="relative">
            <Input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              placeholder="••••••••"
              required
              autoComplete="current-password"
              className="h-11 pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={
                showPassword ? t("hide_password") : t("show_password")
              }
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground/60 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:rounded-sm"
            >
              {showPassword ? (
                <EyeOff className="size-4" />
              ) : (
                <Eye className="size-4" />
              )}
            </button>
          </div>
        </div>

        <div className="-mt-2 flex justify-end">
          <Link
            href="/forgot-password"
            className="text-sm font-medium text-primary hover:underline"
          >
            {tAccess("forgotLink")}
          </Link>
        </div>

        <div className="pt-2">
          <SubmitButton />
        </div>
      </form>
    </div>
  );
}
