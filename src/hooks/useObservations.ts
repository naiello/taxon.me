import {useCallback, useEffect, useState} from "react";

import {fetchObservations} from "../api/inaturalist";
import type {Observation, SearchParams} from "../types";

interface UseObservationsReturn {
    observations: Observation[];
    loading: boolean;
    error: string | null;
    hasMore: boolean;
    loadMore: () => void;
}

/**
 * Pages through observations matching `searchParams`, shuffling each page as it arrives.
 * Observations in `excludeIds` are left out. Both arguments are expected to stay the same for the lifetime of the calling component.
 */
export function useObservations(searchParams: SearchParams, excludeIds?: number[]): UseObservationsReturn {
    const [observations, setObservations] = useState<Observation[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [page, setPage] = useState(1);
    const [loadedPage, setLoadedPage] = useState(0);
    const [totalResults, setTotalResults] = useState(0);
    const [fetchedCount, setFetchedCount] = useState(0);

    useEffect(() => {
        let cancelled = false;
        fetchObservations(searchParams, page, excludeIds)
            .then((result) => {
                if (cancelled) {
                    return;
                }
                setObservations((prev) => [...prev, ...shuffle(result.observations)]);
                setTotalResults(result.total_results);
                setFetchedCount((prev) => prev + result.raw_count);
            })
            .catch((e: unknown) => {
                if (!cancelled) {
                    setError(e instanceof Error ? e.message : "Failed to fetch observations");
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setLoadedPage(page);
                }
            });
        return () => {
            cancelled = true;
        };
    }, [searchParams, page, excludeIds]);

    const loading = loadedPage < page;
    const hasMore = error === null && fetchedCount < totalResults;

    const loadMore = useCallback(() => {
        // Not a functional update, so repeated calls before the next render request the same page
        if (hasMore && !loading) {
            setPage(page + 1);
        }
    }, [hasMore, loading, page]);

    return {observations, loading, error, hasMore, loadMore};
}

function shuffle<T>(items: T[]): T[] {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
}
