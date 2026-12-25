import { useState, useEffect } from "react";
import { searchUsersApi } from "@/api/user.api";

const NONE: any[] = []; // one shared list, so "no results" doesn't look like a change every render

/** People matching the text. `isSearching` stays true until the answer for this exact text is in. */
export function useDebouncedSearchResults(text: string) {
  const query = text.trim();
  const [found, setFound] = useState<{ query: string; results: any[]; failed?: boolean }>({ query: "", results: [] });

  useEffect(() => {
    if (!query) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const response = await searchUsersApi(query);
        if (!cancelled) setFound({ query, results: response?.data?.searchedUsersWithFriends || [] });
      } catch {
        if (!cancelled) setFound({ query, results: [], failed: true });
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  const isCurrent = found.query === query;
  return {
    results: query && isCurrent ? found.results : NONE,
    isSearching: Boolean(query) && !isCurrent,
    failed: isCurrent && Boolean(found.failed),
  };
}
