import {type RefObject, useCallback, useEffect, useId, useRef, useState} from "react";

import {searchTaxa} from "../api/inaturalist";
import {HINT_HIGHLIGHT_CLASS} from "../constants";
import {useClickOutside} from "../hooks/useClickOutside";
import {useDebouncedSearch} from "../hooks/useDebouncedSearch";
import {useEnterKey} from "../hooks/useEnterKey";
import {hasFinePointer} from "../lib/media";
import {hasName} from "../lib/taxon";
import type {TaxonSummary} from "../types";

interface WrongGuess {
    label: string;
    /** Empty when it isn't known which taxon was meant */
    taxonIds: number[];
}

interface Props {
    onSubmit: (suggestion: TaxonSummary | null, rawText: string) => void;
    onSkip: () => void;
    /** Left out of the suggestions, along with their descendants */
    wrongGuesses: WrongGuess[];
    partialCount: number;
    /** Restricts suggestions to descendants of this taxon, excluding the taxon itself */
    withinTaxonId?: number;
    /** Called when the player edits their guess */
    onType?: () => void;
    inputRef?: RefObject<HTMLInputElement | null>;
    highlighted?: boolean;
}

function isRuledOut(taxon: TaxonSummary, guess: WrongGuess): boolean {
    // Common names aren't unique, so only fall back to names when the exact taxon is unknown
    if (guess.taxonIds.length === 0) {
        return hasName(taxon, guess.label);
    }
    return guess.taxonIds.some((id) => taxon.id === id || taxon.ancestor_ids?.includes(id));
}

export function TaxonAutocomplete({
    onSubmit,
    onSkip,
    wrongGuesses,
    partialCount,
    withinTaxonId,
    onType,
    inputRef,
    highlighted = false,
}: Props) {
    const [query, setQuery] = useState("");
    const [open, setOpen] = useState(false);
    const [selected, setSelected] = useState<TaxonSummary | null>(null);
    const [flashClass, setFlashClass] = useState<string | null>(null);
    // The suggestion reached with the arrow keys. The input keeps the actual focus, so that typing still works.
    const [activeId, setActiveId] = useState<number | null>(null);
    const listId = useId();
    const listRef = useRef<HTMLDivElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    useClickOutside(containerRef, () => setOpen(false));

    const search = useCallback((q: string) => searchTaxa(q, withinTaxonId), [withinTaxonId]);
    // Once a suggestion is picked, the input holds its label rather than a search query
    const {results} = useDebouncedSearch(selected ? "" : query, search, 250);
    const suggestions = results.filter(
        (taxon) => taxon.id !== withinTaxonId && !wrongGuesses.some((guess) => isRuledOut(taxon, guess)),
    );
    const showSuggestions = open && suggestions.length > 0;
    // -1 while in the input, or if the active suggestion is no longer in the results
    const activeIndex = showSuggestions ? suggestions.findIndex((taxon) => taxon.id === activeId) : -1;
    const optionId = (taxon: TaxonSummary) => `${listId}-${taxon.id}`;
    const wrongCount = wrongGuesses.length;
    // Only flash for new guesses, not ones already made when returning to a question
    const flashedWrongCount = useRef(wrongCount);
    const flashedPartialCount = useRef(partialCount);

    const triggerFlash = (cls: string) => {
        setFlashClass(cls);
        const t = setTimeout(() => setFlashClass(null), 500);
        return () => clearTimeout(t);
    };

    useEffect(() => {
        if (wrongCount === flashedWrongCount.current) {
            return;
        }
        flashedWrongCount.current = wrongCount;
        // eslint-disable-next-line react-hooks/set-state-in-effect
        return triggerFlash("flash-red");
    }, [wrongCount]);

    useEffect(() => {
        if (partialCount === flashedPartialCount.current) {
            return;
        }
        flashedPartialCount.current = partialCount;
        // eslint-disable-next-line react-hooks/set-state-in-effect
        return triggerFlash("flash-blue");
    }, [partialCount]);

    const handleSelect = (taxon: TaxonSummary) => {
        setSelected(taxon);
        setQuery(taxon.preferred_common_name ? `${taxon.preferred_common_name} (${taxon.name})` : taxon.name);
        setOpen(false);
        setActiveId(null);
    };

    const handleSubmit = () => {
        if (!query.trim()) {
            return;
        }
        onSubmit(selected, query.trim());
        setQuery("");
        setSelected(null);
        setOpen(false);
        setActiveId(null);
    };

    // Picking a suggestion, for one, takes the focus away from the input
    useEnterKey(handleSubmit);

    const moveTo = (index: number) => {
        setActiveId(suggestions[index]?.id ?? null);
        listRef.current?.children[index]?.scrollIntoView({block: "nearest"});
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === "Enter") {
            e.preventDefault();
            // Holding the key down shouldn't pick a suggestion and then submit it straight away
            if (e.repeat) {
                return;
            }
            if (activeIndex >= 0) {
                handleSelect(suggestions[activeIndex]);
            } else {
                handleSubmit();
            }
        } else if (e.key === "ArrowDown" && suggestions.length > 0) {
            e.preventDefault();
            setOpen(true);
            moveTo(Math.min(activeIndex + 1, suggestions.length - 1));
        } else if (e.key === "ArrowUp" && activeIndex >= 0) {
            e.preventDefault();
            // Up from the first suggestion goes back to the input
            moveTo(activeIndex - 1);
        }
    };

    return (
        <div ref={containerRef} className="relative w-full">
            <input
                ref={inputRef}
                // On touch screens, the keyboard would cover the photo before the player has had a look
                autoFocus={hasFinePointer()}
                type="text"
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={showSuggestions}
                aria-controls={showSuggestions ? listId : undefined}
                aria-activedescendant={activeIndex >= 0 ? optionId(suggestions[activeIndex]) : undefined}
                value={query}
                onChange={(e) => {
                    setQuery(e.target.value);
                    setSelected(null);
                    setOpen(true);
                    setActiveId(null);
                    onType?.();
                }}
                onKeyDown={handleKeyDown}
                onFocus={() => setOpen(true)}
                placeholder="Guess the species..."
                className={`w-full px-4 py-3 bg-neutral-800 border border-neutral-700 rounded-lg text-white placeholder-neutral-500 focus:outline-none focus:border-neutral-500 text-base mb-2 ${flashClass ?? ""} ${highlighted ? HINT_HIGHLIGHT_CLASS : ""}`}
            />
            {/* Dropdown above the input on mobile, below on desktop */}
            {showSuggestions && (
                <div
                    ref={listRef}
                    id={listId}
                    role="listbox"
                    aria-label="Suggestions"
                    className="absolute bottom-full left-0 right-0 mb-1 lg:bottom-auto lg:top-full lg:mb-0 lg:mt-1 z-[1000] bg-neutral-800 border border-neutral-700 rounded-lg overflow-hidden max-h-64 overflow-y-auto"
                >
                    {suggestions.map((taxon, index) => (
                        <button
                            key={taxon.id}
                            id={optionId(taxon)}
                            role="option"
                            aria-selected={index === activeIndex}
                            onClick={() => handleSelect(taxon)}
                            className={`w-full text-left px-4 py-2.5 hover:bg-neutral-700 transition-colors border-b border-neutral-700/50 last:border-0 cursor-pointer ${index === activeIndex ? "bg-neutral-700" : ""}`}
                        >
                            <span className="text-white text-base">{taxon.preferred_common_name ?? taxon.name}</span>
                            {taxon.preferred_common_name && (
                                <span className="text-neutral-400 text-sm ml-2 italic">{taxon.name}</span>
                            )}
                            <span className="text-neutral-500 text-sm ml-2">{taxon.rank}</span>
                        </button>
                    ))}
                </div>
            )}
            <div className="flex gap-2">
                <button
                    onClick={onSkip}
                    className="flex-1 py-3 text-white bg-yellow-700 hover:bg-yellow-600 rounded-lg text-base transition-colors cursor-pointer"
                >
                    Skip
                </button>
                <button
                    onClick={handleSubmit}
                    disabled={!query.trim()}
                    className="flex-1 py-3 bg-green-700 hover:bg-green-600 disabled:bg-neutral-700 disabled:text-neutral-500 text-white rounded-lg text-base font-medium transition-colors cursor-pointer disabled:cursor-default"
                >
                    Guess
                </button>
            </div>
        </div>
    );
}
