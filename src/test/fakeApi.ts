import {vi} from "vitest";

// A stand-in for the iNaturalist API, serving canned responses keyed by endpoint path.

const animalia = {id: 1, name: "Animalia", preferred_common_name: "Animals", rank: "kingdom"};
export const aves = {id: 3, name: "Aves", preferred_common_name: "Birds", rank: "class"};
export const turdus = {id: 12716, name: "Turdus", preferred_common_name: "True Thrushes", rank: "genus"};

export const cyanocitta = {
    id: 8228,
    name: "Cyanocitta",
    preferred_common_name: "Crested Jays",
    rank: "genus",
    ancestor_ids: [animalia.id, aves.id, 8228],
};

const robinTaxon = {
    id: 12727,
    name: "Turdus migratorius",
    preferred_common_name: "American Robin",
    rank: "species",
    ancestor_ids: [animalia.id, aves.id, turdus.id, 12727],
};
const blueJayTaxon = {
    id: 8229,
    name: "Cyanocitta cristata",
    preferred_common_name: "Blue Jay",
    rank: "species",
    ancestor_ids: [animalia.id, aves.id, cyanocitta.id, 8229],
};

function observation(id: number, taxon: object | undefined, extra: object = {}) {
    return {
        id,
        taxon,
        photos: [
            {
                id: id * 10,
                url: `https://example.com/photos/${id}/square.jpg`,
                attribution: "(c) someone, some rights reserved (CC BY)",
                license_code: "cc-by",
            },
        ],
        user: {login: "observer"},
        location: "37.75,-119.59",
        ...extra,
    };
}

export const robin = observation(101, robinTaxon);
export const blueJay = observation(102, blueJayTaxon);
export const deadRobin = observation(
    103,
    {...robinTaxon, preferred_common_name: "Dead Robin"},
    {
        annotations: [{controlled_attribute_id: 17, controlled_value_id: 19}],
    },
);
export const unidentified = observation(104, undefined);

export const yosemite = {id: 68542, display_name: "Yosemite National Park", location: "37.84,-119.51"};
export const kueda = {id: 477, login: "kueda", name: "Ken-ichi"};

type Route = (url: URL) => unknown;

export function observationsResponse(observations: object[]) {
    return {results: observations, total_results: observations.length};
}

const defaultRoutes: Record<string, Route> = {
    observations: () => observationsResponse([robin]),
    "observations/species_counts": () => ({results: [], total_results: 1}),
    taxa: () => ({results: [animalia, aves, turdus, cyanocitta, robinTaxon, blueJayTaxon]}),
    "taxa/autocomplete": () => ({results: []}),
    "places/autocomplete": () => ({results: [yosemite]}),
    "users/autocomplete": () => ({results: [kueda]}),
};

/** Replaces fetch with the fake API. Routes can return a JSON body or a Response. */
export function stubApi(routes: Record<string, Route> = {}) {
    const allRoutes = {...defaultRoutes, ...routes};
    const fetchMock = vi.fn((input: string) => {
        const url = new URL(input);
        const route = allRoutes[url.pathname.replace(/^\/v1\//, "")];
        const body = route ? route(url) : new Response("Not found", {status: 404});
        return Promise.resolve(body instanceof Response ? body : Response.json(body));
    });
    vi.stubGlobal("fetch", fetchMock);

    return {
        /** Query parameters of the most recent observations request */
        lastObservationsQuery: () => {
            const urls = fetchMock.mock.calls.map(([input]) => new URL(input));
            return urls.filter((u) => u.pathname === "/v1/observations").at(-1)?.searchParams;
        },
    };
}
