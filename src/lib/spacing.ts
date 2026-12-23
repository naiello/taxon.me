import type {Observation} from "../types";
import {speciesId} from "./taxon";

/** How many other cards to show before a species can come up again */
export const MIN_CARDS_BETWEEN_REPEATS = 15;

/**
 * Puts observations in a random order, keeping those of the same species at least `MIN_CARDS_BETWEEN_REPEATS` cards
 * apart. When only recently shown species are left, the one shown longest ago comes next.
 *
 * @param recentSpeciesIds Species shown before these observations, most recent last
 */
export function shuffleWithSpacing(observations: Observation[], recentSpeciesIds: number[] = []): Observation[] {
    // Taking the first suitable item from a shuffled list is a uniformly random choice among the suitable ones
    const remaining = shuffle(observations).map((observation) => ({
        observation,
        species: speciesId(observation.taxon),
    }));
    const counts = new Map<number, number>();
    for (const {species} of remaining) {
        counts.set(species, (counts.get(species) ?? 0) + 1);
    }
    const shown = [...recentSpeciesIds];
    const result: Observation[] = [];

    while (remaining.length > 0) {
        // Species with many observations need to be started on early enough, or they'd be left to repeat at the end
        const highestCount = Math.max(...counts.values());
        const mostCommon = [...counts.values()].filter((count) => count === highestCount).length;
        const cardsNeeded = (highestCount - 1) * (MIN_CARDS_BETWEEN_REPEATS + 1) + mostCommon;
        const preferMostCommon = cardsNeeded >= remaining.length;

        let index = -1;
        for (let gap = MIN_CARDS_BETWEEN_REPEATS; index === -1; gap--) {
            const recent = new Set(gap > 0 ? shown.slice(-gap) : []);
            if (preferMostCommon) {
                index = remaining.findIndex((r) => !recent.has(r.species) && counts.get(r.species) === highestCount);
            }
            if (index === -1) {
                index = remaining.findIndex((r) => !recent.has(r.species));
            }
        }

        const [{observation, species}] = remaining.splice(index, 1);
        counts.set(species, counts.get(species)! - 1);
        shown.push(species);
        result.push(observation);
    }
    return result;
}

/**
 * Whether any of the `count` cards from `start` shows a species again too soon
 *
 * @param recentSpeciesIds Species shown before these observations, most recent last
 */
export function hasEarlyRepeat(
    observations: Observation[],
    start: number,
    count: number,
    recentSpeciesIds: number[] = [],
): boolean {
    const species = [...recentSpeciesIds, ...observations.slice(0, start + count).map((obs) => speciesId(obs.taxon))];
    const firstIndex = recentSpeciesIds.length + start;
    return species.some(
        (id, i) => i >= firstIndex && species.slice(Math.max(0, i - MIN_CARDS_BETWEEN_REPEATS), i).includes(id),
    );
}

function shuffle<T>(items: T[]): T[] {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
}
