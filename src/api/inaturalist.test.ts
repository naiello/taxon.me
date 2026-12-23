import {describe, expect, it} from "vitest";

import {observationsResponse, stubApi} from "../test/fakeApi";
import type {SearchArea} from "../types";
import {fetchObservations} from "./inaturalist";

describe("fetchObservations", () => {
    // The map-drawn areas can't be exercised through the UI in jsdom, so check what they send directly
    it.each<[string, SearchArea, Record<string, string>]>([
        ["a circle", {type: "gps", lat: 40, lng: -105, radius: 50}, {lat: "40", lng: "-105", radius: "50"}],
        [
            "a rectangle",
            {type: "bbox", nelat: 41, nelng: -104, swlat: 39, swlng: -106},
            {nelat: "41", nelng: "-104", swlat: "39", swlng: "-106"},
        ],
    ])("searches within %s", async (_, area, expected) => {
        const api = stubApi({observations: () => observationsResponse([])});

        await fetchObservations(area, 1);

        const query = Object.fromEntries(api.lastObservationsQuery() ?? []);
        expect(query).toMatchObject(expected);
    });
});
