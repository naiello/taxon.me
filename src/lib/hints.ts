const STORAGE_KEY = "taxon.me:seen-hints:v1";

/** A tip that's shown to each player once, the first time it's relevant */
export type HintId =
    | "guess"
    | "photos"
    | "partial"
    | "quiz-back"
    | "quiz-forward"
    | "map-circle"
    | "map-radius"
    | "map-rectangle";

/** Keeps hints from repeating until the page is reloaded when storage is unavailable */
const seenWithoutStorage = new Set<HintId>();

export function loadSeenHints(): HintId[] {
    try {
        const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
        return [...(Array.isArray(stored) ? (stored as HintId[]) : []), ...seenWithoutStorage];
    } catch {
        return [...seenWithoutStorage];
    }
}

export function markHintSeen(id: HintId) {
    const seen = new Set([...loadSeenHints(), id]);
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify([...seen]));
    } catch {
        seenWithoutStorage.add(id);
    }
}
