import {useState} from "react";

import {searchPlaces} from "../api/inaturalist";
import {useDebouncedSearch} from "../hooks/useDebouncedSearch";
import type {Place} from "../types";

const MAX_RESULTS = 8;

interface Props {
    selectedPlace: Place | null;
    onSelect: (place: Place | null) => void;
}

export function PlaceSearch({selectedPlace, onSelect}: Props) {
    const [query, setQuery] = useState(selectedPlace?.display_name ?? "");
    // Once a place is picked, the input holds its name rather than a search query
    const {results, searching} = useDebouncedSearch(selectedPlace ? "" : query, searchPlaces);

    return (
        <div className="relative">
            <input
                type="text"
                value={query}
                onChange={(e) => {
                    setQuery(e.target.value);
                    onSelect(null);
                }}
                placeholder="Search for a place..."
                className="w-full px-4 py-3 bg-neutral-800 border border-neutral-700 rounded-lg text-white placeholder-neutral-500 focus:outline-none focus:border-neutral-500 text-lg"
                autoFocus
            />
            {searching && <p className="text-neutral-500 text-sm mt-2 px-1">Searching...</p>}
            {results.length > 0 && (
                <ul className="absolute top-full left-0 right-0 mt-2 z-10 bg-neutral-800 border border-neutral-700 rounded-lg overflow-hidden">
                    {results.slice(0, MAX_RESULTS).map((place) => (
                        <li key={place.id}>
                            <button
                                onClick={() => {
                                    setQuery(place.display_name);
                                    onSelect(place);
                                }}
                                className="w-full text-left px-4 py-3 hover:bg-neutral-700 transition-colors border-b border-neutral-700/50 last:border-0 cursor-pointer"
                            >
                                <span className="text-white">{place.display_name}</span>
                                {place.admin_level != null && (
                                    <span className="text-neutral-500 text-sm ml-2">(level {place.admin_level})</span>
                                )}
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
