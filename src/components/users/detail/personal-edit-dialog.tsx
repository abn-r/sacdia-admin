"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Info, Pencil } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { updateUserProfileFromClient } from "@/lib/api/user-profile";
import { userActionErrorKey } from "@/lib/users/action-errors";
import {
  buildPersonalPatch,
  buildPersonalSchema,
  normalizeGender,
  toDateInput,
  type PersonalFormValues,
} from "@/lib/users/personal-form";

const UNSET = "__unset__";

interface PersonalEditButtonProps {
  userId: string;
  fullName: string;
  /** Raw fields of the detail payload. */
  person: {
    name?: string | null;
    paternalLastName?: string | null;
    maternalLastName?: string | null;
    birthday?: string | null;
    gender?: string | null;
    baptism?: boolean | null;
    baptismDate?: string | null;
  };
  /** A dependent profile: no email or phone of its own. */
  familyProfile: boolean;
}

/** «Editar» of Datos personales: opens the form dialog (`PATCH /users/:id`). */
export function PersonalEditButton(props: PersonalEditButtonProps) {
  const t = useTranslations("people.userDetail.personalEdit");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-label={t("actionLabel")}
        onClick={() => setOpen(true)}
      >
        <Pencil aria-hidden="true" />
        {t("action")}
      </Button>
      {open ? <PersonalEditDialog {...props} open={open} onOpenChange={setOpen} /> : null}
    </>
  );
}

function PersonalEditDialog({
  userId,
  fullName,
  person,
  familyProfile,
  open,
  onOpenChange,
}: PersonalEditButtonProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useTranslations("people.userDetail.personalEdit");
  const tErrors = useTranslations("people.userDetail");
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const schema = useMemo(
    () =>
      buildPersonalSchema({
        required: t("errors.required"),
        tooLong: t("errors.tooLong"),
        invalidDate: t("errors.invalidDate"),
        futureDate: t("errors.futureDate"),
        baptismDateRequired: t("errors.baptismDateRequired"),
      }),
    [t],
  );

  const initial = useMemo<PersonalFormValues>(
    () => ({
      name: person.name ?? "",
      paternal_last_name: person.paternalLastName ?? "",
      maternal_last_name: person.maternalLastName ?? "",
      birthday: toDateInput(person.birthday),
      gender: normalizeGender(person.gender),
      baptism: person.baptism === true,
      baptism_date: toDateInput(person.baptismDate),
    }),
    [person],
  );

  const form = useForm<PersonalFormValues>({
    resolver: zodResolver(schema),
    defaultValues: initial,
  });
  const baptized = useWatch({ control: form.control, name: "baptism" });

  async function onSubmit(values: PersonalFormValues) {
    const patch = buildPersonalPatch(values, initial);
    if (Object.keys(patch).length === 0) {
      onOpenChange(false);
      return;
    }
    setPending(true);
    setFormError(null);
    try {
      await updateUserProfileFromClient(userId, patch);
    } catch (error) {
      const key = userActionErrorKey(error);
      setFormError(key === "generic" ? t("saveFailed") : tErrors(`actionErrors.${key}`));
      setPending(false);
      return;
    }
    toast.success(t("saved"));
    onOpenChange(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (pending ? undefined : onOpenChange(next))}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-semibold tracking-tight">{t("title")}</DialogTitle>
          <DialogDescription>{fullName}</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="grid gap-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("name")}</FormLabel>
                  <FormControl>
                    <Input {...field} autoComplete="off" disabled={pending} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="paternal_last_name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("paternal")}</FormLabel>
                    <FormControl>
                      <Input {...field} autoComplete="off" disabled={pending} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="maternal_last_name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("maternal")}</FormLabel>
                    <FormControl>
                      <Input {...field} autoComplete="off" disabled={pending} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="birthday"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("birthday")}</FormLabel>
                    <FormControl>
                      <Input {...field} type="date" disabled={pending} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="gender"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("gender")}</FormLabel>
                    <Select
                      value={field.value === "" ? UNSET : field.value}
                      onValueChange={(next) => field.onChange(next === UNSET ? "" : next)}
                      disabled={pending}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full text-base md:text-sm">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {initial.gender === "" ? (
                          <SelectItem value={UNSET}>{t("genderUnset")}</SelectItem>
                        ) : null}
                        <SelectItem value="M">{t("genderM")}</SelectItem>
                        <SelectItem value="F">{t("genderF")}</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <div className="grid items-start gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="baptism"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center gap-2.5 space-y-0 sm:pt-7">
                    <FormControl>
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={(checked) => field.onChange(checked === true)}
                        disabled={pending}
                      />
                    </FormControl>
                    <FormLabel className="font-normal">{t("baptism")}</FormLabel>
                  </FormItem>
                )}
              />
              {baptized ? (
                <FormField
                  control={form.control}
                  name="baptism_date"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("baptismDate")}</FormLabel>
                      <FormControl>
                        <Input {...field} type="date" disabled={pending} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              ) : null}
            </div>

            {familyProfile ? (
              <div className="flex items-start gap-2.5 rounded-lg bg-muted px-3.5 py-3 text-sm text-muted-foreground">
                <Info className="mt-0.5 size-4 shrink-0 text-info" aria-hidden="true" />
                <p>{t("familyNotice")}</p>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">{t("emailNote")}</p>
            )}

            {formError ? (
              <p role="alert" className="text-sm text-destructive">
                {formError}
              </p>
            ) : null}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={() => onOpenChange(false)}
              >
                {t("cancel")}
              </Button>
              <Button type="submit" loading={pending}>
                {t("save")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
