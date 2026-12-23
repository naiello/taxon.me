import {useCallback, useEffect, useEffectEvent, useMemo, useState} from "react";

import {fetchObservations} from "../api/inaturalist";
import {shuffleWithSpacing} from "../lib/spacing";
import {speciesId} from "../lib/taxon";
import type {Observation, SavedGame, SearchParams} from "../types";

interface UseObservationsReturn {
    observations: Observation[];
    loading: boolean;
    error: string | null;
    hasMore: boolean;
    loadMore: () => void;
}

/**
 * Pages through observations matching `searchParams`, in a random order that spaces out those of the same species.
 * Each page that arrives is mixed in with the loaded observations after the first `fixedCount`, which stay in place.
 *
 * When there's a `resumedGame`, its unfinished question comes first, and observations it already showed are left out.
 * `searchParams` and `resumedGame` are expected to stay the same for the lifetime of the calling component.
 */
export function useObservations(
    searchParams: SearchParams,
    fixedCount: number,
    resumedGame?: SavedGame,
): UseObservationsReturn {
    const resumedObservation = resumedGame?.currentQuestion?.observation;
    const excludeIds = useMemo(
        () => [...(resumedGame?.seenIds ?? []), ...(resumedObservation ? [resumedObservation.id] : [])],
        [resumedGame, resumedObservation],
    );
    const [observations, setObservations] = useState<Observation[]>(resumedObservation ? [resumedObservation] : []);
    const [error, setError] = useState<string | null>(null);
    const [page, setPage] = useState(1);
    const [loadedPage, setLoadedPage] = useState(0);
    const [totalResults, setTotalResults] = useState(0);
    const [fetchedCount, setFetchedCount] = useState(0);

    const addObservations = useEffectEvent((added: Observation[]) => {
        const fixed = observations.slice(0, fixedCount);
        const recentSpeciesIds = [
            ...(resumedGame?.recentSpeciesIds ?? []),
            ...fixed.map((obs) => speciesId(obs.taxon)),
        ];
        const upcoming = [...observations.slice(fixedCount), ...added];
        setObservations([...fixed, ...shuffleWithSpacing(upcoming, recentSpeciesIds)]);
    });

    useEffect(() => {
        let cancelled = false;
        fetchObservations(searchParams, page, excludeIds)
            .then((result) => {
                if (cancelled) {
                    return;
                }
                addObservations(result.observations);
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
