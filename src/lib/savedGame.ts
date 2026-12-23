import type {SavedGame, Score} from "../types";

/** Bump the version when changing SavedGame in a way that older saves can't be read as */
const STORAGE_KEY = "taxon.me:saved-game:v1";

// Storage can be unavailable (e.g. blocked by privacy settings) or full. Resuming is a convenience, so in that
// case the game just isn't saved.

export function loadSavedGame(): SavedGame | null {
    try {
        const json = localStorage.getItem(STORAGE_KEY);
        return json ? (JSON.parse(json) as SavedGame) : null;
    } catch {
        return null;
    }
}

export function saveGame(game: SavedGame) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(game));
    } catch {
        // See above
    }
}

export function clearSavedGame() {
    try {
        localStorage.removeItem(STORAGE_KEY);
    } catch {
        // See above
    }
}

export function hasResults(score: Score): boolean {
    return Object.values(score).some((count) => count > 0);
}
