"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import {
  normalizeRecordTerm,
  RECORD_SEARCH_MIN_LENGTH,
  searchClubRecords,
  searchPeopleRecords,
} from "./record-search";

const DEBOUNCE_MS = 300;
const STALE_MS = 30_000;

type Options = { clubs: boolean; people: boolean };

/** Clubs and people that match `query`, asked to the API once typing stops. */
export function useRecordSearch(query: string, { clubs, people }: Options) {
  const term = normalizeRecordTerm(query);
  const [debounced, setDebounced] = useState(term);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(term), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [term]);

  const longEnough = term.length >= RECORD_SEARCH_MIN_LENGTH;
  const settled = debounced === term;
  const ready = longEnough && settled;

  const clubsQuery = useQuery({
    queryKey: ["global-search", "clubs", debounced],
    queryFn: () => searchClubRecords(debounced),
    enabled: clubs && ready,
    staleTime: STALE_MS,
  });
  const peopleQuery = useQuery({
    queryKey: ["global-search", "people", debounced],
    queryFn: () => searchPeopleRecords(debounced),
    enabled: people && ready,
    staleTime: STALE_MS,
  });

  return {
    term,
    clubs: clubs && ready ? clubsQuery.data : undefined,
    people: people && ready ? peopleQuery.data : undefined,
    searching:
      longEnough &&
      (clubs || people) &&
      (!settled || (clubs && clubsQuery.isFetching) || (people && peopleQuery.isFetching)),
    failed: ready && ((clubs && clubsQuery.isError) || (people && peopleQuery.isError)),
  };
}
