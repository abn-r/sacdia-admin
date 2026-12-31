"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Search, Smartphone, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { searchNotificationPeople, type NotificationPerson } from "@/lib/api/notifications";
import { initialsOf } from "@/lib/notifications/display";
import { cn } from "@/lib/utils";

const MIN_QUERY = 2;
const DEBOUNCE_MS = 250;

/** «Persona»: search by name or email inside the viewer's scope (≥ 2 letters). */
export function ComposePerson({
  value,
  initialQuery,
  onChange,
  invalid,
  errorId,
}: {
  value: NotificationPerson | null;
  /** «Duplicar como nueva» without an id: the name, ready to search. */
  initialQuery: string;
  onChange: (person: NotificationPerson | null) => void;
  invalid: boolean;
  errorId: string;
}) {
  const t = useTranslations("notifications.compose.person");
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<NotificationPerson[]>([]);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const request = useRef(0);

  const trimmed = query.trim();
  useEffect(() => {
    if (trimmed.length < MIN_QUERY) {
      request.current += 1;
      // Clearing stale results when the query gets too short.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setResults([]);
      setStatus("idle");
      return;
    }
    const id = ++request.current;
    setStatus("loading");
    const timer = window.setTimeout(() => {
      searchNotificationPeople(trimmed, 10)
        .then((people) => {
          if (id !== request.current) return;
          setResults(people);
          setActive(0);
          setStatus("ready");
        })
        .catch(() => {
          if (id === request.current) setStatus("error");
        });
    }, DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [trimmed]);

  function pick(person: NotificationPerson) {
    onChange(person);
    setOpen(false);
    setQuery("");
  }

  if (value) {
    return (
      <div className="flex items-center gap-3 rounded-xl bg-muted/60 px-3 py-2.5">
        <span
          aria-hidden
          className="grid size-8 shrink-0 place-items-center rounded-full bg-background text-xs font-semibold text-muted-foreground"
        >
          {initialsOf(value.name)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-foreground">{value.name}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {[value.club_name, value.section_name].filter(Boolean).join(" · ") || value.email}
            {value.has_app ? null : ` · ${t("noApp")}`}
          </span>
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t("change")}
          onClick={() => {
            onChange(null);
            window.setTimeout(() => inputRef.current?.focus(), 0);
          }}
        >
          <X aria-hidden />
        </Button>
      </div>
    );
  }

  const showList = open && trimmed.length >= MIN_QUERY;
  const activeId = showList && results[active] ? `${listId}-${active}` : undefined;

  return (
    <div className="relative">
      <InputGroup>
        <InputGroupAddon>
          <Search className="size-4" aria-hidden />
        </InputGroupAddon>
        <InputGroupInput
          ref={inputRef}
          id="compose-person"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeId}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? errorId : "compose-person-hint"}
          autoComplete="off"
          placeholder={t("placeholder")}
          value={query}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 120)}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setOpen(true);
              setActive((i) => Math.min(results.length - 1, i + 1));
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setActive((i) => Math.max(0, i - 1));
            } else if (event.key === "Enter" && showList && results[active]) {
              event.preventDefault();
              pick(results[active]!);
            } else if (event.key === "Escape" && showList) {
              event.preventDefault();
              event.stopPropagation();
              setOpen(false);
            }
          }}
        />
      </InputGroup>
      <p id="compose-person-hint" className="mt-1.5 text-xs text-muted-foreground">
        {t("hint")}
      </p>
      {showList ? (
        <div className="absolute inset-x-0 top-10 z-20 overflow-hidden rounded-xl border bg-popover shadow-card">
          {status === "loading" && results.length === 0 ? (
            <p className="px-3 py-2.5 text-sm text-muted-foreground">{t("loading")}</p>
          ) : status === "error" ? (
            <p role="alert" className="px-3 py-2.5 text-sm text-muted-foreground">
              {t("error")}
            </p>
          ) : results.length === 0 && status === "ready" ? (
            <p className="px-3 py-2.5 text-sm text-muted-foreground">{t("empty")}</p>
          ) : null}
          <ul id={listId} role="listbox" aria-label={t("results")} className="max-h-64 overflow-y-auto">
            {results.map((person, index) => (
              <li
                key={person.user_id}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => pick(person)}
                onMouseEnter={() => setActive(index)}
                className={cn(
                  "flex cursor-pointer items-center gap-3 px-3 py-2 text-sm",
                  index === active && "bg-muted",
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-foreground">{person.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {[person.club_name, person.section_name].filter(Boolean).join(" · ") || person.email}
                  </span>
                </span>
                {person.has_app ? (
                  <Smartphone aria-label={t("hasApp")} className="size-4 shrink-0 text-muted-foreground" />
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
