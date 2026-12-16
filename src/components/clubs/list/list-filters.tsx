"use client";

import { useTranslations } from "next-intl";
import { Search } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type Option = { label: string; value: number };

/**
 * Search (club, church or district), the district select and, only for roles
 * that see several fields, the field select. The labels stay for screen
 * readers; the placeholder and the «Todos» option say it on screen.
 */
export function ListFilters({
  search,
  onSearchChange,
  district,
  districtOptions,
  onDistrictChange,
  showField,
  field,
  fieldOptions,
  onFieldChange,
}: {
  search: string;
  onSearchChange: (value: string) => void;
  district: string;
  districtOptions: Option[];
  onDistrictChange: (value: string) => void;
  showField: boolean;
  field: string;
  fieldOptions: Option[];
  onFieldChange: (value: string) => void;
}) {
  const t = useTranslations("clubs.list.filters");

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="relative w-[300px] max-sm:w-full">
        <Label htmlFor="clubs-search" className="sr-only">
          {t("searchLabel")}
        </Label>
        <Search
          className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          id="clubs-search"
          type="search"
          autoComplete="off"
          placeholder={t("searchPlaceholder")}
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          className="bg-background pl-9"
        />
      </div>

      {showField ? (
        <div className="w-[220px] max-sm:w-full [&_[data-slot=select-trigger]]:w-full">
          <Label htmlFor="clubs-field" className="sr-only">
            {t("field")}
          </Label>
          <Select value={field} onValueChange={onFieldChange}>
            <SelectTrigger id="clubs-field" className="bg-background">
              <SelectValue placeholder={t("fieldAll")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("fieldAll")}</SelectItem>
              {fieldOptions.map((option) => (
                <SelectItem key={option.value} value={String(option.value)}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : null}

      <div className="w-[220px] max-sm:w-full [&_[data-slot=select-trigger]]:w-full">
        <Label htmlFor="clubs-district" className="sr-only">
          {t("district")}
        </Label>
        <Select value={district} onValueChange={onDistrictChange}>
          <SelectTrigger id="clubs-district" className="bg-background">
            <SelectValue placeholder={t("districtAll")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("districtAll")}</SelectItem>
            {districtOptions.map((option) => (
              <SelectItem key={option.value} value={String(option.value)}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
