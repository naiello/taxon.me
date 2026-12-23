import {type ReactNode, useCallback, useEffect, useEffectEvent, useRef, useState} from "react";

import {useObservations} from "../hooks/useObservations";
import {isDesktop} from "../lib/media";
import type {AppMode, GuessRoundOutcome, Score, SearchParams} from "../types";
import {AboutButton, AboutModal} from "./AboutModal";
import {BrowseCard} from "./BrowseCard";
import {QuizCard} from "./QuizCard";
import {ScoreSummary} from "./ScoreSummary";
import {SegmentedControl} from "./SegmentedControl";

/** Start fetching the next page when fewer than this many observations remain */
const PREFETCH_THRESHOLD = 5;

const MODE_OPTIONS = [
    {value: "quiz", label: "Quiz"},
    {value: "browse", label: "Browse"},
] as const;

const EMPTY_SCORE: Score = {correct: 0, partial: 0, incorrect: 0, skipped: 0};

function describeSearchArea(params: SearchParams): string {
    switch (params.type) {
        case "place":
            return params.place_name;
        case "gps":
            return `${params.lat.toFixed(3)}, ${params.lng.toFixed(3)} (${params.radius} km)`;
        case "bbox":
            return "Map area";
        case "worldwide":
            return "Worldwide";
    }
}

function CenteredMessage({className = "text-neutral-500", children}: {className?: string; children: ReactNode}) {
    return <div className={`h-full flex items-center justify-center px-4 text-center ${className}`}>{children}</div>;
}

interface Props {
    searchParams: SearchParams;
    initialMode?: AppMode;
    onBack: () => void;
}

export function ObservationFeed({searchParams, initialMode = "quiz", onBack}: Props) {
    const {observations, loading, error, hasMore, loadMore} = useObservations(searchParams);
    const containerRef = useRef<HTMLDivElement>(null);

    const [mode, setMode] = useState(initialMode);
    const [quizIndex, setQuizIndex] = useState(0);
    const [score, setScore] = useState(EMPTY_SCORE);
    const [showAbout, setShowAbout] = useState(false);
    const [showBrowseMap, setShowBrowseMap] = useState(isDesktop);
    const quizMode = mode === "quiz";

    const loadMoreIfNearEnd = useCallback(() => {
        const el = containerRef.current;
        if (quizMode || !el) {
            return;
        }
        const cardsFromEnd = (el.scrollHeight - el.scrollTop - el.clientHeight) / el.clientHeight;
        if (cardsFromEnd < PREFETCH_THRESHOLD) {
            loadMore();
        }
    }, [quizMode, loadMore]);

    // After each load, check again in case client-side filtering left too few cards to scroll through
    useEffect(() => {
        if (!loading) {
            loadMoreIfNearEnd();
        }
    }, [loading, loadMoreIfNearEnd]);

    const handleModeChange = (next: AppMode) => {
        // browse -> quiz: start the quiz at the observation currently scrolled into view
        const el = containerRef.current;
        if (next === "quiz" && el && el.clientHeight > 0) {
            setQuizIndex(Math.round(el.scrollTop / el.clientHeight));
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
        if (next >= observations.length - PREFETCH_THRESHOLD) {
            loadMore();
        }
    };

    const quizObs = observations[quizIndex];
    const quizEnded = quizIndex >= observations.length && !hasMore && !loading;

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
                                filterTaxonId={searchParams.taxon_id}
                                onOutcome={handleOutcome}
                                onNext={handleNext}
                            />
                        ) : (
                            loading && (
                                <CenteredMessage>
                                    <div className="animate-pulse">Loading observations...</div>
                                </CenteredMessage>
                            )
                        )}
                    </div>

                    <div
                        ref={containerRef}
                        onScroll={loadMoreIfNearEnd}
                        className={`flex-1 overflow-y-auto ${quizMode ? "hidden" : ""}`}
                        style={{scrollSnapType: "y mandatory"}}
                    >
                        {observations.length === 0 && !loading && (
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
