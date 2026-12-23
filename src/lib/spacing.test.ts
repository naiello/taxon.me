import {describe, expect, it} from "vitest";

import type {Observation} from "../types";
import {MIN_CARDS_BETWEEN_REPEATS as GAP, hasEarlyRepeat, shuffleWithSpacing} from "./spacing";

let nextId = 1;
function observations(species: number, count: number): Observation[] {
    return Array.from({length: count}, () => ({
        id: nextId++,
        photos: [],
        taxon: {id: species, name: `Species ${species}`, rank: "species"},
    }));
}

/** Species numbered `from` up to and including `to` */
const range = (from: number, to: number) => Array.from({length: to - from + 1}, (_, i) => from + i);

const speciesOf = (items: Observation[]) => items.map((obs) => obs.taxon.id);

// The order is random, so check each property over many shuffles
const RUNS = 100;

describe("shuffleWithSpacing", () => {
    it("keeps every observation and leaves enough cards between repeats, even when that's only just possible", () => {
        // 4 of species 1 need at least 3 * (GAP + 1) + 1 cards, which is exactly how many there are
        const pool = [...observations(1, 4), ...range(2, GAP + 1).flatMap((species) => observations(species, 3))];
        for (let run = 0; run < RUNS; run++) {
            const result = shuffleWithSpacing(pool);
            expect(new Set(result)).toEqual(new Set(pool));
            expect(result).toHaveLength(pool.length);
            expect(hasEarlyRepeat(result, 0, result.length)).toBe(false);
        }
    });

    it("takes the species shown beforehand into account", () => {
        const pool = range(1, GAP + 1).flatMap((species) => observations(species, 1));
        for (let run = 0; run < RUNS; run++) {
            const result = speciesOf(shuffleWithSpacing(pool, range(1, GAP)));
            // Each only becomes available again once enough others have been shown since
            expect(result).toEqual([GAP + 1, ...range(1, GAP)]);
        }
    });

    it("repeats the species shown longest ago when there's nothing else", () => {
        const pool = [...observations(1, 2), ...observations(2, 2)];
        expect(speciesOf(shuffleWithSpacing(pool, [1, 2]))).toEqual([1, 2, 1, 2]);
        expect(speciesOf(shuffleWithSpacing(observations(1, 3), [1]))).toEqual([1, 1, 1]);
    });

    it("treats subspecies as the species they belong to", () => {
        const species = {id: 1, name: "Junco hyemalis", rank: "species"};
        const subspecies = [101, 102].map((id) => ({
            id,
            photos: [],
            taxon: {id, name: `Subspecies ${id}`, rank: "subspecies", ancestors: [species]},
        }));
        const pool = [...subspecies, ...range(2, GAP + 1).flatMap((other) => observations(other, 1))];
        for (let run = 0; run < RUNS; run++) {
            const result = speciesOf(shuffleWithSpacing(pool));
            expect(Math.abs(result.indexOf(101) - result.indexOf(102))).toBe(GAP + 1);
        }
    });
});

describe("hasEarlyRepeat", () => {
    it("only considers the given cards, comparing them with the ones before", () => {
        const items = [1, 1, ...range(2, GAP + 1), 2].flatMap((species) => observations(species, 1));
        expect(hasEarlyRepeat(items, 0, 2)).toBe(true);
        expect(hasEarlyRepeat(items, 1, 1)).toBe(true);
        expect(hasEarlyRepeat(items, 2, GAP)).toBe(false);
        expect(hasEarlyRepeat(items, 2, GAP + 1)).toBe(true);
        expect(hasEarlyRepeat(items, 2, GAP, [GAP + 1])).toBe(false);
        expect(hasEarlyRepeat(items, 0, 1, [1])).toBe(true);
    });
});
