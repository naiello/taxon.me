import {Fragment, type ReactNode, useCallback, useEffect, useRef, useState} from "react";

import {userUrl} from "../api/inaturalist";
import {useHints} from "../hooks/useHints";
import {useObservations} from "../hooks/useObservations";
import {isDesktop} from "../lib/media";
import {clearSavedGame, hasResults, loadSavedGame, saveGame} from "../lib/savedGame";
import {describeFilters, describeSearchArea} from "../lib/search";
import {MIN_CARDS_BETWEEN_REPEATS, hasEarlyRepeat} from "../lib/spacing";
import {speciesId} from "../lib/taxon";
import type {AppMode, GuessRoundOutcome, QuizRound, SavedGame, Score, SearchParams} from "../types";
import {AboutButton, AboutModal} from "./AboutModal";
import {BrowseCard} from "./BrowseCard";
import {ExternalLink} from "./ExternalLink";
import {QuizCard} from "./QuizCard";
import {QuizNavigation} from "./QuizNavigation";
import {ScoreSummary} from "./ScoreSummary";

/** Start fetching the next page when fewer than this many observations remain */
const PREFETCH_THRESHOLD = 5;
/**
 * When a species is about to repeat too soon, look for others by fetching more pages, up to this many unseen
 * observations. Limits the requests made when there's little variety to find, e.g. in a search for a single species.
 */
const MAX_UNSEEN_FOR_VARIETY = 300;

const EMPTY_SCORE: Score = {correct: 0, partial: 0, incorrect: 0, skipped: 0};
const NEW_ROUND: QuizRound = {guesses: [], outcome: null};

function CenteredMessage({className = "text-neutral-500", children}: {className?: string; children: ReactNode}) {
    return <div className={`h-full flex items-center justify-center px-4 text-center ${className}`}>{children}</div>;
}

interface Props {
    searchParams: SearchParams;
    mode: AppMode;
    /** A saved game to continue from the question it was left on, keeping its score */
    resumedGame?: SavedGame;
    onBack: () => void;
}

export function ObservationFeed({searchParams, mode, resumedGame, onBack}: Props) {
    /** The question on screen, which is an earlier one than the current question if the player has gone back */
    const [quizIndex, setQuizIndex] = useState(0);
    /** Progress on each question, by its index in `observations` */
    const [rounds, setRounds] = useState<Record<number, QuizRound>>(
        resumedGame?.currentQuestion ? {0: resumedGame.currentQuestion.round} : {},
    );
    const [score, setScore] = useState(resumedGame?.score ?? EMPTY_SCORE);
    /** How many of `observations`, from the start, have been shown */
    const [seenCount, setSeenCount] = useState(1);
    const [showAbout, setShowAbout] = useState(false);
    const [showBrowseMap, setShowBrowseMap] = useState(isDesktop);
    const quizMode = mode === "quiz";
    /** The furthest question reached. Past the end of `observations` when waiting for more or when none are left. */
    const currentQuizIndex = seenCount - 1;

    // While browsing, the card after the last seen one can already be partly scrolled into view, so keep it in place too
    const fixedCount = quizMode ? seenCount : seenCount + 1;
    const {observations, loading, error, hasMore, loadMore} = useObservations(searchParams, fixedCount, resumedGame);
    const containerRef = useRef<HTMLDivElement>(null);

    const loadMoreIfNearEnd = useCallback(() => {
        if (quizMode) {
            const needsVariety =
                observations.length - seenCount < MAX_UNSEEN_FOR_VARIETY &&
                hasEarlyRepeat(observations, seenCount, PREFETCH_THRESHOLD, resumedGame?.recentSpeciesIds);
            if (observations.length - currentQuizIndex <= PREFETCH_THRESHOLD || needsVariety) {
                loadMore();
            }
            return;
        }
        const el = containerRef.current;
        if (!el) {
            return;
        }
        const cardsFromEnd = (el.scrollHeight - el.scrollTop - el.clientHeight) / el.clientHeight;
        if (cardsFromEnd < PREFETCH_THRESHOLD) {
            loadMore();
        }
    }, [quizMode, currentQuizIndex, seenCount, observations, loadMore, resumedGame]);

    // After each load, check again in case client-side filtering left too few observations
    useEffect(() => {
        if (!loading) {
            loadMoreIfNearEnd();
        }
    }, [loading, loadMoreIfNearEnd]);

    const handleScroll = () => {
        const el = containerRef.current;
        if (el && el.clientHeight > 0) {
            const index = Math.round(el.scrollTop / el.clientHeight);
            setSeenCount((prev) => Math.max(prev, index + 1));
        }
        loadMoreIfNearEnd();
    };

    const handleOutcome = useCallback((outcome: GuessRoundOutcome) => {
        setScore((prev) => ({...prev, [outcome]: prev[outcome] + 1}));
    }, []);

    const updateRound = (index: number, update: (prev: QuizRound) => QuizRound) => {
        setRounds((prev) => ({...prev, [index]: update(prev[index] ?? NEW_ROUND)}));
    };

    const handleNext = () => {
        dismissHint();
        const next = quizIndex + 1;
        setQuizIndex(next);
        setSeenCount((prev) => Math.max(prev, next + 1));
    };

    const quizObs = observations[quizIndex];
    const viewingEarlier = quizIndex < currentQuizIndex;
    // Stays true while looking back, so that a finished game isn't saved again
    const quizEnded = currentQuizIndex >= observations.length && !hasMore && !loading;

    const {activeHint, dismissHint} = useHints(
        !quizMode || error || !quizObs ? [] : viewingEarlier ? ["quiz-forward"] : quizIndex > 0 ? ["quiz-back"] : [],
    );

    const handlePrevious = () => {
        // Going back several questions in a row shouldn't close the hint about going forward
        if (activeHint === "quiz-back") {
            dismissHint();
        }
        setQuizIndex(quizIndex - 1);
    };

    const handleSkipToCurrent = () => {
        dismissHint();
        setQuizIndex(currentQuizIndex);
    };

    // Save as the game progresses rather than on leaving, so it also survives the page being closed or reloaded
    useEffect(() => {
        if (!quizMode || error || (observations.length === 0 && !resumedGame)) {
            return;
        }
        if (quizEnded) {
            clearSavedGame();
            return;
        }
        if (observations.length === 0) {
            return;
        }
        // Starting a new game shouldn't lose the progress of an earlier one until the new one has some of its own
        if (!hasResults(score)) {
            const existing = loadSavedGame();
            if (existing && hasResults(existing.score)) {
                return;
            }
        }
        // Missing while waiting for more observations to load
        const currentObs = observations.at(currentQuizIndex);
        const currentRound = rounds[currentQuizIndex] ?? NEW_ROUND;
        const unfinished = currentObs !== undefined && currentRound.outcome === null;
        const newlySeen = observations.slice(0, unfinished ? currentQuizIndex : seenCount);
        saveGame({
            searchParams,
            score,
            seenIds: [...(resumedGame?.seenIds ?? []), ...newlySeen.map((obs) => obs.id)],
            recentSpeciesIds: [
                ...(resumedGame?.recentSpeciesIds ?? []),
                ...newlySeen.map((obs) => speciesId(obs.taxon)),
            ].slice(-MIN_CARDS_BETWEEN_REPEATS),
            currentQuestion: unfinished ? {observation: currentObs, round: currentRound} : undefined,
            lastPlayedAt: Date.now(),
        });
    }, [
        quizMode,
        error,
        quizEnded,
        observations,
        seenCount,
        currentQuizIndex,
        rounds,
        score,
        searchParams,
        resumedGame,
    ]);

    const filters = describeFilters(searchParams);

    return (
        <div className="h-full flex flex-col">
            {/* Header */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 bg-neutral-900/90 backdrop-blur-sm z-10 shrink-0">
                <button
                    onClick={onBack}
                    className="text-neutral-400 hover:text-white transition-colors cursor-pointer text-2xl leading-none"
                >
                    ←
                </button>
                <div className="flex flex-col flex-1 min-w-0">
                    <span className="text-base text-neutral-300 truncate">{describeSearchArea(searchParams)}</span>
                    {filters.length > 0 && (
                        <span
                            title={filters.map(({label}) => label).join(" · ")}
                            className="text-sm text-neutral-400 truncate"
                        >
                            {filters.map(({label, login}, i) => (
                                <Fragment key={label}>
                                    {i > 0 && " · "}
                                    {login ? (
                                        <ExternalLink
                                            href={userUrl(login)}
                                            className="hover:text-white transition-colors"
                                        >
                                            {label}
                                        </ExternalLink>
                                    ) : (
                                        label
                                    )}
                                </Fragment>
                            ))}
                        </span>
                    )}
                </div>
                {quizMode && <ScoreSummary score={score} className="hidden sm:flex" />}
                {quizMode && !error && (
                    <QuizNavigation
                        canGoBack={quizIndex > 0}
                        canGoForward={viewingEarlier}
                        onBack={handlePrevious}
                        onForward={handleNext}
                        onSkipToCurrent={handleSkipToCurrent}
                        activeHint={
                            activeHint === "quiz-back" ? "back" : activeHint === "quiz-forward" ? "forward" : null
                        }
                        onDismissHint={dismissHint}
                    />
                )}
                <AboutButton onClick={() => setShowAbout(true)} className="shrink-0" />
                {/* On its own row on phones, where there's no room beside the buttons */}
                {quizMode && <ScoreSummary score={score} className="flex basis-full justify-center sm:hidden" />}
            </div>

            {showAbout && <AboutModal onClose={() => setShowAbout(false)} />}

            {error ? (
                <CenteredMessage className="text-red-400">{error}</CenteredMessage>
            ) : quizMode ? (
                <div className="flex-1 overflow-hidden">
                    {quizEnded && !viewingEarlier ? (
                        <CenteredMessage>No more observations</CenteredMessage>
                    ) : quizObs ? (
                        <QuizCard
                            key={quizIndex}
                            observation={quizObs}
                            filterTaxonId={searchParams.taxon_id}
                            round={rounds[quizIndex] ?? NEW_ROUND}
                            onRoundChange={(update) => updateRound(quizIndex, update)}
                            hintsPaused={activeHint !== null}
                            onGuess={dismissHint}
                            onOutcome={handleOutcome}
                            onNext={handleNext}
                        />
                    ) : (
                        <CenteredMessage>
                            <div className="animate-pulse">Loading observations...</div>
                        </CenteredMessage>
                    )}
                </div>
            ) : (
                <div
                    ref={containerRef}
                    onScroll={handleScroll}
                    className="flex-1 overflow-y-auto"
                    style={{scrollSnapType: "y mandatory"}}
                >
                    {observations.length === 0 && !loading && !hasMore && (
                        <CenteredMessage>No observations found</CenteredMessage>
                    )}

                    {observations.map((obs) => (
                        <BrowseCard
                            key={obs.id}
                            observation={obs}
                            showMap={showBrowseMap}
                            onShowMapChange={setShowBrowseMap}
                        />
                    ))}

                    {loading && (
                        <div
                            className="flex items-center justify-center text-neutral-500"
                            style={{height: observations.length === 0 ? "100%" : "80px"}}
                        >
                            <div className="animate-pulse">Loading observations...</div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
