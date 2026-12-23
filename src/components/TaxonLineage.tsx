import {taxonUrl} from "../api/inaturalist";
import type {TaxonSummary} from "../types";
import {ExternalLink} from "./ExternalLink";

const KEY_RANKS = new Set(["kingdom", "phylum", "class", "order", "family", "genus"]);

interface Props {
    ancestors: TaxonSummary[];
    /** If set, only show ancestors up to and including this taxon ID */
    upToId?: number;
    /** If set, this taxon ID is highlighted in blue; all others are gray */
    highlightId?: number;
    /** If set, this taxon ID is blue and all subsequent taxa are red */
    partialId?: number;
    className?: string;
}

export function TaxonLineage({ancestors, upToId, highlightId, partialId, className = ""}: Props) {
    const cutIdx = upToId != null ? ancestors.findIndex((a) => a.id === upToId) : -1;
    const chain = cutIdx !== -1 ? ancestors.slice(0, cutIdx + 1) : ancestors;
    const filtered = chain.filter((a) => KEY_RANKS.has(a.rank));
    if (filtered.length === 0) {
        return null;
    }

    const partialIdx = partialId != null ? filtered.findIndex((a) => a.id === partialId) : -1;

    const colorClass = (a: TaxonSummary, i: number): string => {
        if (partialIdx !== -1) {
            if (i === partialIdx) {
                return "text-blue-400";
            }
            return i > partialIdx ? "text-red-400" : "text-neutral-500";
        }
        if (highlightId != null) {
            return a.id === highlightId ? "text-blue-400" : "text-neutral-500";
        }
        return "";
    };

    return (
        <p className={`text-xs ${className}`}>
            {filtered.map((a, i) => (
                <span key={a.id}>
                    {i > 0 && <span className="text-neutral-600 mx-0.5">›</span>}
                    <ExternalLink href={taxonUrl(a.id)} className={`hover:underline ${colorClass(a, i)}`}>
                        {a.preferred_common_name || a.name}
                    </ExternalLink>
                </span>
            ))}
        </p>
    );
}
