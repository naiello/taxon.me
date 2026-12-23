import {useRef, useState} from "react";

import {observationUrl, searchTaxa, taxonUrl} from "../api/inaturalist";
import {HINT_HIGHLIGHT_CLASS, OUTCOME_LABELS} from "../constants";
import {useEnterKey} from "../hooks/useEnterKey";
import {useHints} from "../hooks/useHints";
import {isDesktop} from "../lib/media";
import {hasName} from "../lib/taxon";
import type {Guess, GuessRoundOutcome, Observation, QuizRound, TaxonSummary} from "../types";
import {ExternalLink} from "./ExternalLink";
import {HintTooltip} from "./HintTooltip";
import {ObservationMap} from "./ObservationMap";
import {ObserverLine} from "./ObserverLine";
import {PhotoCarousel} from "./PhotoCarousel";
import {TaxonAutocomplete} from "./TaxonAutocomplete";
import {TaxonLineage} from "./TaxonLineage";
import {ChevronDownIcon, EmptyCircleIcon, OutcomeIcon} from "./icons";

interface Props {
    observation: Observation;
    /** The group observations are filtered to, which the player already knows the answer belongs to */
    filterTaxonId?: number;
    round: QuizRound;
    onRoundChange: (update: (prev: QuizRound) => QuizRound) => void;
    /** Holds back this card's hints while one is open elsewhere on the page */
    hintsPaused: boolean;
    onGuess: () => void;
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

export function QuizCard({
    observation,
    filterTaxonId,
    round: {guesses, outcome},
    onRoundChange,
    hintsPaused,
    onGuess,
    onOutcome,
    onNext,
}: Props) {
    const [historyExpanded, setHistoryExpanded] = useState(false);
    const [showMap, setShowMap] = useState(isDesktop);
    const guessInputRef = useRef<HTMLInputElement>(null);
    const photoArrowRef = useRef<HTMLButtonElement>(null);
    const partialIconRef = useRef<HTMLSpanElement>(null);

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
            onRoundChange((prev) => ({
                ...prev,
                guesses: prev.guesses.map((g) => (g === guess ? {...guess, result: "incorrect", taxonIds} : g)),
            }));
        } catch {
            // The guess is still matched by name
        }
    };

    const finish = (result: GuessRoundOutcome) => {
        onRoundChange((prev) => ({...prev, outcome: result}));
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

        // The player has moved on from any open hint. This also makes way for the one about partial guesses.
        dismissHint();
        onGuess();

        const newGuesses = [...guesses, guess];
        onRoundChange((prev) => ({...prev, guesses: newGuesses}));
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

    const guessing = outcome === null;

    useEnterKey(onNext, !guessing);

    const {activeHint, dismissHint} = useHints(
        hintsPaused
            ? []
            : [
                  ...(guessing ? (["guess"] as const) : []),
                  ...(guessing && mostSpecificPartial ? (["partial"] as const) : []),
                  ...(observation.photos.length > 1 ? (["photos"] as const) : []),
              ],
    );

    return (
        <div className="h-full flex flex-col lg:flex-row">
            {/* Photo area */}
            <div className="flex-1 min-h-0 relative overflow-hidden">
                <PhotoCarousel
                    photos={observation.photos}
                    arrowRef={photoArrowRef}
                    arrowsHighlighted={activeHint === "photos"}
                    onNavigate={activeHint === "photos" ? dismissHint : undefined}
                />
            </div>

            {/* Controls panel — bottom bar on mobile, sidebar on desktop */}
            <div className="shrink-0 bg-neutral-900 px-5 py-4 flex flex-col gap-4 lg:w-96 lg:h-full lg:overflow-y-auto lg:justify-center-safe">
                {outcome === null ? (
                    <>
                        <TaxonAutocomplete
                            onSubmit={checkGuess}
                            onSkip={() => finish("skipped")}
                            wrongGuesses={guesses.filter((g) => g.result === "incorrect")}
                            partialCount={partialGuesses.length}
                            withinTaxonId={knownTaxonId}
                            inputRef={guessInputRef}
                            highlighted={activeHint === "guess"}
                            // On phones, the suggestions appear in the same place as these hints
                            onType={activeHint === "photos" ? undefined : dismissHint}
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
                                <span
                                    key={slotKey}
                                    ref={guesses[i] === mostSpecificPartial ? partialIconRef : undefined}
                                    className={`rounded-full ${
                                        activeHint === "partial" && guesses[i] === mostSpecificPartial
                                            ? `${HINT_HIGHLIGHT_CLASS} ring-offset-4 ring-offset-neutral-900`
                                            : ""
                                    }`}
                                >
                                    <OutcomeIcon outcome={guesses[i].result} size={16} />
                                </span>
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

            {activeHint === "guess" && (
                <HintTooltip
                    key="guess"
                    anchorRef={guessInputRef}
                    placement="above"
                    desktopPlacement="side"
                    onDismiss={dismissHint}
                >
                    <p>
                        Your goal is to guess the <strong>species</strong> in {MAX_GUESSES} guesses. Not sure? Guess a
                        broader group to narrow down the options, such as “Owls” for a Snowy Owl.
                    </p>
                </HintTooltip>
            )}
            {activeHint === "photos" && (
                <HintTooltip key="photos" anchorRef={photoArrowRef} placement="side" onDismiss={dismissHint}>
                    <p>This observation has more than one photo. Use the arrows to see the others.</p>
                </HintTooltip>
            )}
            {activeHint === "partial" && mostSpecificPartial && (
                <HintTooltip
                    key="partial"
                    anchorRef={partialIconRef}
                    placement="above"
                    desktopPlacement="below"
                    onDismiss={dismissHint}
                >
                    <p>
                        <OutcomeIcon outcome="partial" size={14} className="inline align-[-2px]" /> means you’re partly
                        right: the species belongs to <strong>{mostSpecificPartial.label}</strong>. Suggestions will now
                        only include taxa within that group.
                    </p>
                </HintTooltip>
            )}
        </div>
    );
}
