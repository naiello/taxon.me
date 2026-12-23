import {OUTCOME_LABELS} from "../constants";
import type {GuessRoundOutcome, Score} from "../types";
import {OutcomeIcon} from "./icons";

const DISPLAY_ORDER: GuessRoundOutcome[] = ["correct", "incorrect", "partial", "skipped"];

interface Props {
    score: Score;
    className?: string;
}

export function ScoreSummary({score, className = ""}: Props) {
    return (
        <span className={`items-center gap-3 text-sm whitespace-nowrap ${className}`}>
            {DISPLAY_ORDER.map((outcome) => (
                <span key={outcome} className="flex items-center gap-1" title={OUTCOME_LABELS[outcome]}>
                    <OutcomeIcon outcome={outcome} size={12} />
                    <span className="text-neutral-300">{score[outcome]}</span>
                </span>
            ))}
        </span>
    );
}
