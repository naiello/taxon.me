import type {GuessRoundOutcome} from "./types";

export const DEFAULT_RADIUS_KM = 25;
export const MIN_RADIUS_KM = 5;
export const MAX_RADIUS_KM = 1000;

export const OUTCOME_LABELS: Record<GuessRoundOutcome, string> = {
    correct: "Correct",
    incorrect: "Incorrect",
    partial: "Partial",
    skipped: "Skipped",
};
