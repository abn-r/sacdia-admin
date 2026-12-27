"use client";

import { useEffect, useState } from "react";

import { listAdminUsers, type AdminUser } from "@/lib/api/admin-users";

export const REGISTERED_SEARCH_MIN = 3;
const REGISTERED_SEARCH_LIMIT = 8;
const REGISTERED_SEARCH_DELAY_MS = 300;

export type RegisteredPerson = {
  user_id: string;
  name: string;
  picture_url: string | null;
  /** Clubs where the person holds an active or pending place. */
  clubs: string[];
  /** Photo and personal data done; the club step closes when they get the role. */
  profileComplete: boolean;
};

type Result = { term: string; people: RegisteredPerson[]; more: boolean; failed: boolean };

export function toRegisteredPerson(user: AdminUser): RegisteredPerson {
  const clubs = (user.club_assignments ?? [])
    .map((row) => [row.club_name, row.section_name].filter(Boolean).join(" · "))
    .filter(Boolean);
  return {
    user_id: user.user_id,
    name: user.full_name || [user.name, user.paternal_last_name].filter(Boolean).join(" "),
    picture_url: user.user_image ?? null,
    clubs: [...new Set(clubs)],
    profileComplete:
      user.post_registration?.profile_picture_complete !== false &&
      user.post_registration?.personal_info_complete !== false,
  };
}

/**
 * Searches the registered people of the actor's territory (`GET /admin/users`
 * applies the scope). Idle until `term` has `REGISTERED_SEARCH_MIN` letters.
 */
export function useRegisteredPeople(term: string, enabled: boolean) {
  const [result, setResult] = useState<Result | null>(null);
  const active = enabled && term.length >= REGISTERED_SEARCH_MIN;

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      listAdminUsers({ search: term, active: true, page: 1, limit: REGISTERED_SEARCH_LIMIT })
        .then((found) => {
          if (cancelled) return;
          setResult({
            term,
            people: found.items.filter((user) => !user.is_deleted).map(toRegisteredPerson),
            more: (found.meta?.total ?? 0) > found.items.length,
            failed: !found.endpointAvailable,
          });
        })
        .catch(() => {
          if (!cancelled) setResult({ term, people: [], more: false, failed: true });
        });
    }, REGISTERED_SEARCH_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [active, term]);

  const current = active && result?.term === term ? result : null;
  return { active, loading: active && !current, result: current };
}
