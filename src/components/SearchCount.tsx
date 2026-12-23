import {useSearchCounts} from "../hooks/useSearchCounts";
import type {SearchCounts, SearchParams} from "../types";

// The counts are approximate, so don't show more precision than they have
const numberFormat = new Intl.NumberFormat("en-US", {maximumSignificantDigits: 3});

function describeCounts({observations, species}: SearchCounts): string {
    if (observations === 0) {
        return "No observations found";
    }
    const text = `About ${numberFormat.format(observations)} ${observations === 1 ? "observation" : "observations"}`;
    return species ? `${text} of ${numberFormat.format(species)} species` : text;
}

interface Props {
    searchParams: SearchParams | null;
}

/** Tells the user roughly how much their search will find */
export function SearchCount({searchParams}: Props) {
    const {counts, loading} = useSearchCounts(searchParams);

    // Keeps its height while empty, so the form doesn't shift when the counts arrive
    return (
        <p aria-live="polite" className="min-h-5 mb-2 text-sm text-neutral-400 text-center">
            {loading && <span className="animate-pulse">Counting observations…</span>}
            {counts && describeCounts(counts)}
        </p>
    );
}
