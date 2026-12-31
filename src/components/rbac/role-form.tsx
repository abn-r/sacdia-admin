"use client";

import { useState, useTransition } from "react";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { FormModalBody, FormModalFooter, useFormModal } from "@/components/shared/form-modal";
import { useRoleLabel } from "@/lib/auth/role-labels";
import { notifyRoleCreated } from "@/lib/rbac/events";
import { createRoleAction } from "@/lib/rbac/actions";
import { activePermissionIds, isProtectedRole } from "@/lib/rbac/copy-role-permissions";
import { ROLE_NAME_MAX_LENGTH, validateRoleName } from "@/lib/rbac/role-name";
import type { RbacActionState, Role } from "@/lib/rbac/types";

const ROLES_PATH = "/dashboard/configuration/roles";
const MAX_DESCRIPTION = 500;

interface CreateRoleFormProps {
  /** Roles the new one can start from (active ones; protected are left out here). */
  roles: Role[];
}

export function CreateRoleForm({ roles }: CreateRoleFormProps) {
  const t = useTranslations("rbac");
  const modal = useFormModal(ROLES_PATH);
  const roleLabel = useRoleLabel();
  const [isPending, startTransition] = useTransition();

  const [roleName, setRoleName] = useState("");
  const [description, setDescription] = useState("");
  const [roleCategory, setRoleCategory] = useState<"GLOBAL" | "CLUB">("GLOBAL");
  const [copyFrom, setCopyFrom] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [roleNameError, setRoleNameError] = useState<string | null>(null);

  const sources = roles.filter((role) => role.active && !isProtectedRole(role));

  function validate(): { field: "role_name" | null; message: string } | null {
    const nameError = validateRoleName(roleName.trim());
    if (nameError) return { field: "role_name", message: t(`validation.role_name_${nameError}`) };
    if (description.trim().length < 10) return { field: null, message: t("validation.description_min_length") };
    if (description.trim().length > MAX_DESCRIPTION) {
      return { field: null, message: t("validation.description_max_length") };
    }
    return null;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const validation = validate();
    if (validation) {
      if (validation.field === "role_name") {
        setRoleNameError(validation.message);
        setError(null);
      } else {
        setRoleNameError(null);
        setError(validation.message);
      }
      return;
    }
    setError(null);
    setRoleNameError(null);

    const source = sources.find((role) => role.role_id === copyFrom);
    const formData = new FormData();
    formData.set("role_name", roleName.trim());
    formData.set("description", description.trim());
    formData.set("role_category", roleCategory);
    formData.set("permission_ids", source ? activePermissionIds(source).join(",") : "");

    startTransition(async () => {
      const result = await createRoleAction({} as RbacActionState, formData);
      if (result?.error) {
        if (result.field === "role_name") {
          setRoleNameError(result.error);
          setError(null);
        } else {
          setError(result.error);
        }
        return;
      }
      if (result?.ok) {
        toast.success(t("toasts.role_created", { name: roleName.trim() }));
        if (result.roleId) notifyRoleCreated(result.roleId);
        modal.complete();
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
      <FormModalBody stepKey={0} direction="forward" className="space-y-5">
        {error && (
          <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="role_name">
              {t("roleForm.roleName")} <span className="ml-0.5 text-destructive">*</span>
            </Label>
            <Input
              id="role_name"
              value={roleName}
              onChange={(e) => {
                setRoleName(e.target.value);
                if (roleNameError) setRoleNameError(null);
              }}
              placeholder={t("roleForm.roleNamePlaceholder")}
              title={t("roleForm.roleNameTitle")}
              maxLength={ROLE_NAME_MAX_LENGTH}
              autoComplete="off"
              aria-invalid={roleNameError ? true : undefined}
              aria-describedby={roleNameError ? "role_name-error" : "role_name-hint"}
              required
            />
            {roleNameError ? (
              <p id="role_name-error" role="alert" className="text-xs text-destructive">
                {roleNameError}
              </p>
            ) : null}
            <p id="role_name-hint" className="text-xs text-muted-foreground">
              {t("roleForm.roleNameHint")}
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="role_category">
              {t("roleForm.category")} <span className="ml-0.5 text-destructive">*</span>
            </Label>
            <NativeSelect
              id="role_category"
              className="w-full"
              value={roleCategory}
              onChange={(e) => setRoleCategory(e.target.value as "GLOBAL" | "CLUB")}
            >
              <option value="GLOBAL">{t("roleForm.categoryGlobal")}</option>
              <option value="CLUB">{t("roleForm.categoryClub")}</option>
            </NativeSelect>
            <p className="text-xs text-muted-foreground">{t("roleForm.categoryImmutableTooltip")}</p>
          </div>

          <div className="space-y-2 sm:col-span-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="description">
                {t("roleForm.description")} <span className="ml-0.5 text-destructive">*</span>
              </Label>
              <span
                className={`text-xs tabular-nums ${
                  description.length > MAX_DESCRIPTION ? "text-destructive" : "text-muted-foreground"
                }`}
              >
                {description.length}/{MAX_DESCRIPTION}
              </span>
            </div>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t("roleForm.descriptionPlaceholder")}
              className="min-h-[100px] resize-none"
              minLength={10}
              maxLength={MAX_DESCRIPTION}
              required
            />
            <p className="text-xs text-muted-foreground">{t("roleForm.descriptionHint")}</p>
          </div>

          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="copy_from">{t("roleForm.copyFrom")}</Label>
            <NativeSelect
              id="copy_from"
              className="w-full"
              value={copyFrom}
              onChange={(e) => setCopyFrom(e.target.value)}
            >
              <option value="">{t("roleForm.copyFromNone")}</option>
              {sources.map((role) => (
                <option key={role.role_id} value={role.role_id}>
                  {t("roleForm.copyFromOption", {
                    name: roleLabel(role.role_name),
                    count: role.permissions_count ?? activePermissionIds(role).length,
                  })}
                </option>
              ))}
            </NativeSelect>
            <p className="text-xs text-muted-foreground">{t("roleForm.copyFromHint")}</p>
          </div>
        </div>
      </FormModalBody>

      <FormModalFooter>
        <Button type="button" variant="outline" onClick={modal.close}>
          {t("roleForm.cancel")}
        </Button>
        <Button loading={isPending} type="submit">
          {isPending ? (
            t("roleForm.creating")
          ) : (
            <>
              <Save className="size-4" />
              {t("roleForm.createRole")}
            </>
          )}
        </Button>
      </FormModalFooter>
    </form>
  );
}
