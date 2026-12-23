import {describe, expect, it} from "vitest";

import {titleCaseName} from "./titleCase";

describe("titleCaseName", () => {
    it.each([
        ["red deadnettle", "Red Deadnettle"],
        ["American Robin", "American Robin"],
        ["red-winged blackbird", "Red-winged Blackbird"],
        ["eastern screech-owl", "Eastern Screech-Owl"],
        ["lily of the valley", "Lily of the Valley"],
        ["the sicklepod", "The Sicklepod"],
        ["d'orbigny's woodcreeper", "d'Orbigny's Woodcreeper"],
        ["cooper's hawk", "Cooper's Hawk"],
        ["épinette (blanche)", "Épinette (Blanche)"],
        ["シジュウカラ", "シジュウカラ"],
        ["", ""],
    ])("turns %j into %j", (name, expected) => {
        expect(titleCaseName(name)).toBe(expected);
    });
});
