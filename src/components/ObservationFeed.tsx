import {Fragment, type ReactNode, useCallback, useEffect, useEffectEvent, useRef, useState} from "react";

import {userUrl} from "../api/inaturalist";
import {useObservations} from "../hooks/useObservations";
import {isDesktop} from "../lib/media";
import {clearSavedGame, hasResults, loadSavedGame, saveGame} from "../lib/savedGame";
import {describeFilters, describeSearchArea} from "../lib/search";
import {MIN_CARDS_BETWEEN_REPEATS, hasEarlyRepeat} from "../lib/spacing";
import {speciesId} from "../lib/taxon";
import type {AppMode, GuessRoundOutcome, SavedGame, Score, SearchParams} from "../types";
import {AboutButton, AboutModal} from "./AboutModal";
import {BrowseCard} from "./BrowseCard";
import {ExternalLink} from "./ExternalLink";
import {QuizCard} from "./QuizCard";
import {ScoreSummary} from "./ScoreSummary";
import {SegmentedControl} from "./SegmentedControl";

/** Start fetching the next page when fewer than this many observations remain */
const PREFETCH_THRESHOLD = 5;
/**
 * When a species is about to repeat too soon, look for others by fetching more pages, up to this many unseen
 * observations. Limits the requests made when there's little variety to find, e.g. in a search for a single species.
 */
const MAX_UNSEEN_FOR_VARIETY = 300;

const MODE_OPTIONS = [
    {value: "quiz", label: "Quiz"},
    {value: "browse", label: "Browse"},
] as const;

const EMPTY_SCORE: Score = {correct: 0, partial: 0, incorrect: 0, skipped: 0};

function CenteredMessage({className = "text-neutral-500", children}: {className?: string; children: ReactNode}) {
    return <div className={`h-full flex items-center justify-center px-4 text-center ${className}`}>{children}</div>;
}

interface Props {
    searchParams: SearchParams;
    initialMode?: AppMode;
    /** A saved game to continue, keeping its score and leaving out the observations it already showed */
    resumedGame?: SavedGame;
    onBack: () => void;
}

export function ObservationFeed({searchParams, initialMode = "quiz", resumedGame, onBack}: Props) {
    const [mode, setMode] = useState(initialMode);
    const [quizIndex, setQuizIndex] = useState(0);
    const [score, setScore] = useState(resumedGame?.score ?? EMPTY_SCORE);
    /** How many of `observations`, from the start, have been shown in either mode */
    const [seenCount, setSeenCount] = useState(1);
    /** Whether quiz mode has been used, as opposed to only browsing */
    const [quizStarted, setQuizStarted] = useState(initialMode === "quiz");
    const [showAbout, setShowAbout] = useState(false);
    const [showBrowseMap, setShowBrowseMap] = useState(isDesktop);
    const quizMode = mode === "quiz";

    // While browsing, the card after the last seen one can already be partly scrolled into view, so keep it in place too
    const fixedCount = quizMode ? seenCount : seenCount + 1;
    const {observations, loading, error, hasMore, loadMore} = useObservations(searchParams, fixedCount, resumedGame);
    const containerRef = useRef<HTMLDivElement>(null);

    const loadMoreIfNearEnd = useCallback(() => {
        if (quizMode) {
            const needsVariety =
                observations.length - seenCount < MAX_UNSEEN_FOR_VARIETY &&
                hasEarlyRepeat(observations, seenCount, PREFETCH_THRESHOLD, resumedGame?.recentSpeciesIds);
            if (observations.length - quizIndex <= PREFETCH_THRESHOLD || needsVariety) {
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
    }, [quizMode, quizIndex, seenCount, observations, loadMore, resumedGame]);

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

    const handleModeChange = (next: AppMode) => {
        // browse -> quiz: start the quiz at the observation currently scrolled into view
        const el = containerRef.current;
        if (next === "quiz" && el && el.clientHeight > 0) {
            setQuizIndex(Math.round(el.scrollTop / el.clientHeight));
        }
        if (next === "quiz") {
            setQuizStarted(true);
        }
        setMode(next);
    };

    // quiz -> browse: scroll the feed to the observation the quiz was on
    const scrollToQuizIndex = useEffectEvent(() => {
        const el = containerRef.current;
        if (el) {
            el.scrollTop = quizIndex * el.clientHeight;
        }
    });
    useEffect(() => {
        if (!quizMode) {
            scrollToQuizIndex();
        }
    }, [quizMode]);

    const handleOutcome = useCallback((outcome: GuessRoundOutcome) => {
        setScore((prev) => ({...prev, [outcome]: prev[outcome] + 1}));
    }, []);

    const handleNext = () => {
        const next = quizIndex + 1;
        setQuizIndex(next);
        setSeenCount((prev) => Math.max(prev, next + 1));
    };

    const quizObs = observations[quizIndex];
    const quizEnded = quizIndex >= observations.length && !hasMore && !loading;

    // Save as the game progresses rather than on leaving, so it also survives the page being closed or reloaded
    useEffect(() => {
        if (!quizStarted || error || (observations.length === 0 && !resumedGame)) {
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
        const newlySeen = observations.slice(0, seenCount);
        saveGame({
            searchParams,
            score,
            seenIds: [...(resumedGame?.seenIds ?? []), ...newlySeen.map((obs) => obs.id)],
            recentSpeciesIds: [
                ...(resumedGame?.recentSpeciesIds ?? []),
                ...newlySeen.map((obs) => speciesId(obs.taxon)),
            ].slice(-MIN_CARDS_BETWEEN_REPEATS),
            lastPlayedAt: Date.now(),
        });
    }, [quizStarted, error, quizEnded, observations, seenCount, score, searchParams, resumedGame]);

    const filters = describeFilters(searchParams);

    return (
        <div className="h-full flex flex-col">
            {/* Header */}
            <div className="flex items-center gap-4 px-4 py-3 bg-neutral-900/90 backdrop-blur-sm z-10 shrink-0">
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
                    {quizMode && <ScoreSummary score={score} className="flex sm:hidden" />}
                </div>
                {quizMode && <ScoreSummary score={score} className="hidden sm:flex" />}
                <SegmentedControl
                    options={MODE_OPTIONS}
                    value={mode}
                    onChange={handleModeChange}
                    className="shrink-0"
                />
                <AboutButton onClick={() => setShowAbout(true)} className="shrink-0" />
            </div>

            {showAbout && <AboutModal onClose={() => setShowAbout(false)} />}

            {error ? (
                <CenteredMessage className="text-red-400">{error}</CenteredMessage>
            ) : (
                <>
                    <div className={`flex-1 overflow-hidden ${quizMode ? "" : "hidden"}`}>
                        {quizEnded ? (
                            <CenteredMessage>No more observations</CenteredMessage>
                        ) : quizObs ? (
                            <QuizCard
                                key={quizObs.id}
                                observation={quizObs}
                                visible={quizMode}
                                filterTaxonId={searchParams.taxon_id}
                                onOutcome={handleOutcome}
                                onNext={handleNext}
                            />
                        ) : (
                            <CenteredMessage>
                                <div className="animate-pulse">Loading observations...</div>
                            </CenteredMessage>
                        )}
                    </div>

                    <div
                        ref={containerRef}
                        onScroll={handleScroll}
                        className={`flex-1 overflow-y-auto ${quizMode ? "hidden" : ""}`}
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
                </>
            )}
        </div>
    );
}
