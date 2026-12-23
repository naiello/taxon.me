import {describe, expect, it} from "vitest";

import type {Observation} from "../types";
import {hasEarlyRepeat, shuffleWithSpacing} from "./spacing";

let nextId = 1;
function observations(species: number, count: number): Observation[] {
    return Array.from({length: count}, () => ({
        id: nextId++,
        photos: [],
        taxon: {id: species, name: `Species ${species}`, rank: "species"},
    }));
}

const speciesOf = (items: Observation[]) => items.map((obs) => obs.taxon.id);

// The order is random, so check each property over many shuffles
const RUNS = 100;

describe("shuffleWithSpacing", () => {
    it("keeps every observation and leaves five cards between repeats, even when that's only just possible", () => {
        // 4 of species 1 need at least 3 * 6 + 1 = 19 cards
        const pool = [...observations(1, 4), ...[2, 3, 4, 5, 6].flatMap((species) => observations(species, 3))];
        for (let run = 0; run < RUNS; run++) {
            const result = shuffleWithSpacing(pool);
            expect(new Set(result)).toEqual(new Set(pool));
            expect(result).toHaveLength(pool.length);
            expect(hasEarlyRepeat(result, 0, result.length)).toBe(false);
        }
    });

    it("takes the species shown beforehand into account", () => {
        const pool = [1, 2, 3, 4, 5, 6].flatMap((species) => observations(species, 1));
        for (let run = 0; run < RUNS; run++) {
            const result = speciesOf(shuffleWithSpacing(pool, [1, 2, 3, 4, 5]));
            // Each only becomes available again once five others have been shown since
            expect(result).toEqual([6, 1, 2, 3, 4, 5]);
        }
    });

    it("repeats the species shown longest ago when there's nothing else", () => {
        const pool = [...observations(1, 2), ...observations(2, 2)];
        expect(speciesOf(shuffleWithSpacing(pool, [1, 2]))).toEqual([1, 2, 1, 2]);
        expect(speciesOf(shuffleWithSpacing(observations(1, 3), [1]))).toEqual([1, 1, 1]);
    });

    it("treats subspecies as the species they belong to", () => {
        const species = {id: 1, name: "Junco hyemalis", rank: "species"};
        const subspecies = [11, 12].map((id) => ({
            id,
            photos: [],
            taxon: {id, name: `Subspecies ${id}`, rank: "subspecies", ancestors: [species]},
        }));
        const pool = [...subspecies, ...[2, 3, 4, 5, 6].flatMap((other) => observations(other, 1))];
        for (let run = 0; run < RUNS; run++) {
            const result = speciesOf(shuffleWithSpacing(pool));
            expect(Math.abs(result.indexOf(11) - result.indexOf(12))).toBe(6);
        }
    });
});

describe("hasEarlyRepeat", () => {
    it("only considers the given cards, comparing them with the ones before", () => {
        const items = [1, 1, 2, 3, 4, 5, 6, 2].flatMap((species) => observations(species, 1));
        expect(hasEarlyRepeat(items, 0, 2)).toBe(true);
        expect(hasEarlyRepeat(items, 1, 1)).toBe(true);
        expect(hasEarlyRepeat(items, 2, 5)).toBe(false);
        expect(hasEarlyRepeat(items, 2, 6)).toBe(true);
        expect(hasEarlyRepeat(items, 2, 5, [6])).toBe(false);
        expect(hasEarlyRepeat(items, 0, 1, [1])).toBe(true);
    });
});
