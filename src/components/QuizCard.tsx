import {useState} from "react";

import {observationUrl, searchTaxa, taxonUrl} from "../api/inaturalist";
import {OUTCOME_LABELS} from "../constants";
import {isDesktop} from "../lib/media";
import {hasName} from "../lib/taxon";
import type {GuessRoundOutcome, Observation, TaxonSummary} from "../types";
import {ExternalLink} from "./ExternalLink";
import {ObservationMap} from "./ObservationMap";
import {ObserverLine} from "./ObserverLine";
import {PhotoCarousel} from "./PhotoCarousel";
import {TaxonAutocomplete} from "./TaxonAutocomplete";
import {TaxonLineage} from "./TaxonLineage";
import {ChevronDownIcon, EmptyCircleIcon, OutcomeIcon} from "./icons";

type Guess =
    | {result: "correct"; label: string}
    // A guess typed without picking a suggestion has no taxonIds until they're looked up
    | {result: "incorrect"; label: string; taxonIds: number[]}
    // A guess of one of the taxon's ancestors; ancestorIndex is its position in ancestor_ids
    | {result: "partial"; label: string; taxonId: number; ancestorIndex: number};

interface Props {
    observation: Observation;
    /** The group observations are filtered to, which the player already knows the answer belongs to */
    filterTaxonId?: number;
    onOutcome: (outcome: GuessRoundOutcome) => void;
    onNext: () => void;
}

const MAX_GUESSES = 5;
const GUESS_SLOT_KEYS = Array.from({length: MAX_GUESSES}, (_, i) => `guess-slot-${i}`);

const OUTCOME_BADGE_CLASSES: Record<GuessRoundOutcome, string> = {
    correct: "bg-green-900/70 text-green-400",
    partial: "bg-blue-900/70 text-blue-400",
    incorrect: "bg-red-900/70 text-red-400",
    skipped: "bg-yellow-900/70 text-yellow-400",
};

export function QuizCard({observation, filterTaxonId, onOutcome, onNext}: Props) {
    const [guesses, setGuesses] = useState<Guess[]>([]);
    /** Set once the round is over */
    const [outcome, setOutcome] = useState<GuessRoundOutcome | null>(null);
    const [historyExpanded, setHistoryExpanded] = useState(false);
    const [showMap, setShowMap] = useState(isDesktop);

    const taxon = observation.taxon;
    const ancestors = taxon.ancestors ?? [];
    // Guessing the species of a subspecies observation also counts as correct
    const acceptableIds = new Set([taxon.id, ...ancestors.filter((t) => t.rank === "species").map((t) => t.id)]);

    const resolveTaxon = (rawText: string): TaxonSummary | null => {
        return [taxon, ...ancestors].find((t) => hasName(t, rawText)) ?? null;
    };

    /** Finds the taxa a typed guess refers to, so their descendants can be left out of the suggestions */
    const lookUpTaxonIds = async (guess: Guess) => {
        try {
            const matches = (await searchTaxa(guess.label)).filter((t) => hasName(t, guess.label));
            // Never rule out the answer's own lineage, whose names are missing if its ancestors failed to load
            const taxonIds = matches.map((t) => t.id).filter((id) => !taxon.ancestor_ids?.includes(id));
            setGuesses((prev) => prev.map((g) => (g === guess ? {...guess, result: "incorrect", taxonIds} : g)));
        } catch {
            // The guess is still matched by name
        }
    };

    const finish = (result: GuessRoundOutcome) => {
        setOutcome(result);
        onOutcome(result);
    };

    const checkGuess = (suggestion: TaxonSummary | null, rawText: string) => {
        const resolved = suggestion ?? resolveTaxon(rawText);
        const label = resolved ? resolved.preferred_common_name || resolved.name : rawText.trim();
        const ancestorIndex = resolved ? (taxon.ancestor_ids ?? []).indexOf(resolved.id) : -1;

        let guess: Guess;
        if (resolved && acceptableIds.has(resolved.id)) {
            guess = {result: "correct", label};
        } else if (resolved && ancestorIndex !== -1) {
            guess = {result: "partial", label, taxonId: resolved.id, ancestorIndex};
        } else {
            guess = {result: "incorrect", label, taxonIds: resolved ? [resolved.id] : []};
        }

        const newGuesses = [...guesses, guess];
        setGuesses(newGuesses);
        if (guess.result === "correct") {
            finish("correct");
        } else if (newGuesses.length >= MAX_GUESSES) {
            finish(newGuesses.some((g) => g.result === "partial") ? "partial" : "incorrect");
        } else if (guess.result === "incorrect" && !resolved) {
            void lookUpTaxonIds(guess);
        }
    };

    const partialGuesses = guesses.filter((g) => g.result === "partial");
    const mostSpecificPartial =
        partialGuesses.length === 0
            ? null
            : partialGuesses.reduce((best, cur) => (cur.ancestorIndex > best.ancestorIndex ? cur : best));

    // The most specific taxon the answer is known to be in. A partial guess can be broader than the filter.
    const filterIndex = filterTaxonId === undefined ? -1 : (taxon.ancestor_ids ?? []).indexOf(filterTaxonId);
    const knownTaxonId =
        mostSpecificPartial && mostSpecificPartial.ancestorIndex > filterIndex
            ? mostSpecificPartial.taxonId
            : filterTaxonId;

    return (
        <div className="h-full flex flex-col lg:flex-row">
            {/* Photo area */}
            <div className="flex-1 min-h-0 relative overflow-hidden">
                <PhotoCarousel photos={observation.photos} />
            </div>

            {/* Controls panel — bottom bar on mobile, sidebar on desktop */}
            <div className="shrink-0 bg-neutral-900 px-5 py-4 flex flex-col gap-4 lg:w-96 lg:h-full lg:overflow-y-auto lg:justify-center">
                {outcome === null ? (
                    <>
                        <TaxonAutocomplete
                            onSubmit={checkGuess}
                            onSkip={() => finish("skipped")}
                            wrongGuesses={guesses.filter((g) => g.result === "incorrect")}
                            partialCount={partialGuesses.length}
                            withinTaxonId={knownTaxonId}
                        />
                        {mostSpecificPartial && (
                            <TaxonLineage
                                ancestors={ancestors}
                                upToId={mostSpecificPartial.taxonId}
                                highlightId={mostSpecificPartial.taxonId}
                                className="text-center"
                            />
                        )}
                    </>
                ) : (
                    <>
                        {/* Species info with result badge */}
                        <div className="text-center">
                            <div className="flex items-center justify-center gap-2 flex-wrap">
                                <h3 className="text-lg font-bold text-white">
                                    <ExternalLink
                                        href={observationUrl(observation.id)}
                                        className="hover:text-neutral-200 transition-colors"
                                    >
                                        {taxon.preferred_common_name ?? taxon.name}
                                    </ExternalLink>
                                </h3>
                                <span
                                    className={`text-xs font-medium px-2 py-0.5 rounded-full ${OUTCOME_BADGE_CLASSES[outcome]}`}
                                >
                                    {OUTCOME_LABELS[outcome]}
                                </span>
                            </div>
                            <p className="text-neutral-300 italic text-sm">
                                <ExternalLink
                                    href={taxonUrl(taxon.id)}
                                    className="hover:text-neutral-100 transition-colors"
                                >
                                    {taxon.name}
                                </ExternalLink>
                            </p>
                            <TaxonLineage
                                ancestors={ancestors}
                                partialId={outcome === "partial" ? mostSpecificPartial?.taxonId : undefined}
                                className="text-neutral-400 text-center mt-0.5"
                            />
                        </div>

                        <button
                            onClick={onNext}
                            className="w-full py-3 bg-green-700 hover:bg-green-600 text-white rounded-lg font-medium text-base transition-colors cursor-pointer"
                        >
                            Next
                        </button>
                    </>
                )}

                {/* Guess history */}
                <div>
                    {/* Guess slots + mobile toggle */}
                    <div className="flex gap-3 items-center justify-center">
                        <span className="text-neutral-400 text-sm">Guesses:</span>
                        {GUESS_SLOT_KEYS.map((slotKey, i) =>
                            i < guesses.length ? (
                                <OutcomeIcon key={slotKey} outcome={guesses[i].result} size={16} />
                            ) : (
                                <EmptyCircleIcon key={slotKey} size={16} className="text-neutral-600" />
                            ),
                        )}
                        {guesses.length > 0 && (
                            <button
                                className="lg:hidden text-neutral-400 hover:text-neutral-200 transition-colors ml-1"
                                onClick={() => setHistoryExpanded((e) => !e)}
                                aria-label={historyExpanded ? "Hide guess history" : "Show guess history"}
                            >
                                <ChevronDownIcon
                                    className={`transition-transform ${historyExpanded ? "rotate-180" : ""}`}
                                />
                            </button>
                        )}
                    </div>

                    {/* Guess list — always visible on desktop, collapsible on mobile */}
                    {guesses.length > 0 && (
                        <div className={`mt-2 flex justify-center ${historyExpanded ? "" : "hidden"} lg:flex`}>
                            <div className="flex flex-col gap-1">
                                {guesses.map((guess, i) => (
                                    <div key={GUESS_SLOT_KEYS[i]} className="flex items-center gap-2 text-sm">
                                        <OutcomeIcon outcome={guess.result} size={12} className="shrink-0" />
                                        <span className="text-neutral-300 truncate">{guess.label}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* Observer + location + map */}
                <div className="flex flex-col gap-2">
                    <ObserverLine observation={observation} className="justify-center" />
                    {observation.location && (
                        <div className="flex flex-col items-center gap-1">
                            <button
                                onClick={() => setShowMap((s) => !s)}
                                className="text-neutral-500 hover:text-neutral-300 text-xs transition-colors cursor-pointer flex items-center gap-1"
                            >
                                {showMap ? "Hide location" : "Show location"}
                                <ChevronDownIcon
                                    size={12}
                                    className={`transition-transform ${showMap ? "rotate-180" : ""}`}
                                />
                            </button>
                            {showMap && (
                                <>
                                    {observation.place_guess && (
                                        <p className="text-neutral-500 text-xs text-center">
                                            {observation.place_guess}
                                        </p>
                                    )}
                                    <ObservationMap
                                        observation={observation}
                                        className="h-40 w-full lg:aspect-square lg:h-auto rounded-lg border border-neutral-700"
                                    />
                                </>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
