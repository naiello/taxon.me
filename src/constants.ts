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

export const TAXON_OPTIONS = [
    {label: "All", taxon_id: undefined},
    {label: "Birds", taxon_id: 3},
    {label: "Mammals", taxon_id: 40151},
    {label: "Plants", taxon_id: 47126},
    {label: "Insects", taxon_id: 47158},
    {label: "Fungi", taxon_id: 47170},
    {label: "Reptiles", taxon_id: 26036},
    {label: "Amphibians", taxon_id: 20978},
    {label: "Fish", taxon_id: 47178},
    {label: "Spiders", taxon_id: 47119},
    {label: "Molluscs", taxon_id: 47115},
];
