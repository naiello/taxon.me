import {useEffect, useState} from "react";

interface UseDebouncedSearchReturn<T> {
    results: T[];
    searching: boolean;
}

/**
 * Runs `search` once `query` has stopped changing for `delayMs`, ignoring responses to stale queries.
 * A blank query yields no results. `search` should be stable (or memoized) since changing it re-runs the search.
 */
export function useDebouncedSearch<T>(
    query: string,
    search: (query: string) => Promise<T[]>,
    delayMs = 300,
): UseDebouncedSearchReturn<T> {
    const [results, setResults] = useState<T[]>([]);
    const [searching, setSearching] = useState(false);
    const isBlank = !query.trim();

    useEffect(() => {
        if (isBlank) {
            return;
        }
        let cancelled = false;
        const timeout = setTimeout(async () => {
            setSearching(true);
            try {
                const found = await search(query);
                if (!cancelled) {
                    setResults(found);
                }
            } catch {
                if (!cancelled) {
                    setResults([]);
                }
            } finally {
                if (!cancelled) {
                    setSearching(false);
                }
            }
        }, delayMs);
        return () => {
            cancelled = true;
            clearTimeout(timeout);
            setSearching(false);
        };
    }, [query, isBlank, search, delayMs]);

    return {results: isBlank ? [] : results, searching: !isBlank && searching};
}
