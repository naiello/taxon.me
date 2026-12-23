import {Fragment, useState} from "react";

import {TAXON_OPTIONS} from "../constants";
import {describeSearchArea} from "../lib/search";
import {formatTimeAgo} from "../lib/time";
import type {SavedGame} from "../types";
import {ScoreSummary} from "./ScoreSummary";

interface Props {
    game: SavedGame;
    onResume: () => void;
    onDismiss: () => void;
}

export function ResumeBanner({game, onResume, onDismiss}: Props) {
    const {searchParams, score, lastPlayedAt} = game;
    const [lastPlayed] = useState(() => formatTimeAgo(lastPlayedAt));

    const group = TAXON_OPTIONS.find((opt) => opt.taxon_id === searchParams.taxon_id);
    const details = [
        describeSearchArea(searchParams),
        searchParams.taxon_id == null ? "All groups" : group?.label,
        ...(searchParams.users ?? []).map((u) => `@${u.login}`),
    ].filter((detail) => detail != null);

    return (
        <section
            aria-label="Resume game"
            className="relative w-full max-w-md mb-6 p-4 bg-green-950/60 border border-green-800 rounded-lg"
        >
            <button
                onClick={onDismiss}
                aria-label="Discard saved game"
                className="absolute top-1.5 right-1.5 w-8 h-8 flex items-center justify-center text-xl leading-none text-neutral-400 hover:text-white transition-colors cursor-pointer"
            >
                ×
            </button>
            <h2 className="font-bold pr-8">Resume game?</h2>
            <p className="mt-1 text-sm text-neutral-300 break-words">
                {details.map((detail, i) => (
                    <Fragment key={detail}>
                        {i > 0 && <span className="text-neutral-500"> · </span>}
                        {detail}
                    </Fragment>
                ))}
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <ScoreSummary score={score} className="flex" />
                    <span className="text-sm text-neutral-400">{lastPlayed}</span>
                </div>
                <button
                    onClick={onResume}
                    className="px-4 py-2 bg-green-700 hover:bg-green-600 text-white rounded-lg font-medium text-sm transition-colors cursor-pointer"
                >
                    Resume
                </button>
            </div>
        </section>
    );
}
