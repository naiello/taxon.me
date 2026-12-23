import {useEffect, useState} from "react";

import {fetchSearchCounts} from "../api/inaturalist";
import type {SearchCounts, SearchParams} from "../types";

interface UseSearchCountsReturn {
    /** Null while loading, if loading failed, or if there's no search */
    counts: SearchCounts | null;
    loading: boolean;
}

/** Counts what matches `searchParams` once they've stopped changing for `delayMs` */
export function useSearchCounts(searchParams: SearchParams | null, delayMs = 300): UseSearchCountsReturn {
    // Compared by value, so callers can pass a new object on every render
    const key = searchParams && JSON.stringify(searchParams);
    const [loaded, setLoaded] = useState<{key: string; counts: SearchCounts | null} | null>(null);

    useEffect(() => {
        if (key === null) {
            return;
        }
        let cancelled = false;
        const timeout = setTimeout(async () => {
            const counts = await fetchSearchCounts(JSON.parse(key) as SearchParams).catch(() => null);
            if (!cancelled) {
                setLoaded({key, counts});
            }
        }, delayMs);
        return () => {
            cancelled = true;
            clearTimeout(timeout);
        };
    }, [key, delayMs]);

    const isCurrent = loaded?.key === key;
    return {counts: isCurrent ? (loaded?.counts ?? null) : null, loading: key !== null && !isCurrent};
}
