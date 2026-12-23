import type {GeoJsonObject} from "geojson";

import {titleCaseName} from "../lib/titleCase";
import type {
    Coordinates,
    INaturalistUser,
    Observation,
    Photo,
    Place,
    SearchCounts,
    SearchParams,
    TaxonSummary,
} from "../types";

const BASE_URL = "https://api.inaturalist.org/v1";
const SITE_URL = "https://www.inaturalist.org";
const OBSERVATIONS_PER_PAGE = 100;
const TAXA_PER_REQUEST = 200;
const ALIVE_OR_DEAD_TERM_ID = 17;
const ALIVE_TERM_VALUE_ID = 18;
const EVIDENCE_OF_PRESENCE_TERM_ID = 22;
const ORGANISM_TERM_VALUE_ID = 24;

interface ApiResponse<T> {
    results: T[];
    total_results?: number;
}

interface ApiPlaceResult {
    id: number;
    display_name: string;
    admin_level?: number;
    location?: string;
    geometry_geojson?: GeoJsonObject;
}

interface ApiTaxonResult {
    id: number;
    name: string;
    preferred_common_name?: string;
    rank?: string;
    ancestor_ids?: number[];
}

interface ApiUserResult {
    id: number;
    login: string;
    name?: string | null;
    icon_url?: string | null;
    observations_count?: number;
}

interface ApiAnnotation {
    controlled_attribute_id?: number;
    controlled_value_id?: number;
}

interface ApiPhoto {
    id: number;
    url: string;
    attribution?: string;
    license_code?: string | null;
}

interface ApiObservationResult {
    id: number;
    photos?: ApiPhoto[];
    taxon?: ApiTaxonResult;
    user?: {login: string; name?: string | null};
    place_guess?: string;
    location?: string;
    observed_on_string?: string;
    obscured?: boolean;
    public_positional_accuracy?: number;
    annotations?: ApiAnnotation[];
}

type ApiObservationWithTaxon = ApiObservationResult & {taxon: ApiTaxonResult};

interface FetchObservationsResult {
    observations: Observation[];
    total_results: number;
    /** Number of results the API returned, before client-side filtering */
    raw_count: number;
}

export const taxonUrl = (id: number) => `${SITE_URL}/taxa/${id}`;
export const observationUrl = (id: number) => `${SITE_URL}/observations/${id}`;
export const userUrl = (login: string) => `${SITE_URL}/people/${login}`;

export function getPhotoUrl(
    url: string,
    size: "square" | "small" | "medium" | "large" | "original" = "medium",
): string {
    return url.replace(/\/square\./, `/${size}.`);
}

async function fetchResults<T>(
    path: string,
    params: Record<string, string> | URLSearchParams,
): Promise<ApiResponse<T>> {
    const res = await fetch(`${BASE_URL}/${path}?${new URLSearchParams(params)}`);
    if (!res.ok) {
        throw new Error(`Request to ${path} failed: ${res.status}`);
    }
    return (await res.json()) as ApiResponse<T>;
}

export async function searchPlaces(query: string): Promise<Place[]> {
    if (!query.trim()) {
        return [];
    }
    const data = await fetchResults<ApiPlaceResult>("places/autocomplete", {q: query});
    return data.results.map((p) => ({
        id: p.id,
        display_name: p.display_name,
        admin_level: p.admin_level,
        location: parseCoordinates(p.location),
        geometry_geojson: p.geometry_geojson,
    }));
}

export async function searchTaxa(query: string, taxonId?: number): Promise<TaxonSummary[]> {
    if (!query.trim()) {
        return [];
    }
    const params: Record<string, string> = {q: query, per_page: "15"};
    if (taxonId != null) {
        params.taxon_id = String(taxonId);
    }
    const data = await fetchResults<ApiTaxonResult>("taxa/autocomplete", params);
    return data.results.map(mapTaxon);
}

export async function searchUsers(query: string): Promise<INaturalistUser[]> {
    if (!query.trim()) {
        return [];
    }
    const data = await fetchResults<ApiUserResult>("users/autocomplete", {q: query, per_page: "10"});
    return data.results.map((u) => ({
        id: u.id,
        login: u.login,
        name: u.name ?? undefined,
        icon_url: u.icon_url ?? undefined,
        observations_count: u.observations_count,
    }));
}

/** Query parameters selecting the observations that match a search */
function searchQuery(search: SearchParams): URLSearchParams {
    const params = new URLSearchParams({
        quality_grade: "research",
        photos: "true",
        photo_licensed: "true",
    });

    switch (search.type) {
        case "place":
            params.set("place_id", String(search.place_id));
            break;
        case "gps":
            params.set("lat", String(search.lat));
            params.set("lng", String(search.lng));
            params.set("radius", String(search.radius));
            break;
        case "bbox":
            params.set("nelat", String(search.nelat));
            params.set("nelng", String(search.nelng));
            params.set("swlat", String(search.swlat));
            params.set("swlng", String(search.swlng));
            break;
        case "worldwide":
            break;
    }
    if (search.taxon_id != null) {
        params.set("taxon_id", String(search.taxon_id));
    }
    if (search.users?.length) {
        params.set("user_id", search.users.map((u) => u.id).join(","));
    }
    return params;
}

/**
 * Counts what matches a search, without loading any of it. The counts are slightly high, since `fetchObservations`
 * also leaves out some observations after loading them.
 */
export async function fetchSearchCounts(search: SearchParams): Promise<SearchCounts> {
    const params = searchQuery(search);
    params.set("per_page", "0");
    const [observations, species] = await Promise.all([
        fetchResults("observations", params),
        // The number of observations is still useful without the number of species
        fetchResults("observations/species_counts", params).catch(() => null),
    ]);
    if (observations.total_results == null) {
        throw new Error("Response is missing the number of observations");
    }
    return {observations: observations.total_results, species: species?.total_results};
}

/** Fetches a page of observations, leaving out any in `excludeIds` */
export async function fetchObservations(
    search: SearchParams,
    page: number,
    excludeIds: number[] = [],
): Promise<FetchObservationsResult> {
    const params = searchQuery(search);
    params.set("per_page", String(OBSERVATIONS_PER_PAGE));
    params.set("page", String(page));
    params.set("order", "desc");
    params.set("order_by", "created_at");

    const data = await fetchResults<ApiObservationResult>("observations", params);

    const excluded = new Set(excludeIds);
    const usable = data.results.filter(
        (raw): raw is ApiObservationWithTaxon =>
            raw.taxon != null &&
            licensedPhotos(raw).length > 0 &&
            !excluded.has(raw.id) &&
            annotationIsUnsetOr(raw, ALIVE_OR_DEAD_TERM_ID, ALIVE_TERM_VALUE_ID) &&
            annotationIsUnsetOr(raw, EVIDENCE_OF_PRESENCE_TERM_ID, ORGANISM_TERM_VALUE_ID),
    );
    const ancestorIds = new Set(usable.flatMap((raw) => raw.taxon.ancestor_ids ?? []));
    const taxaById = await fetchTaxaByIds([...ancestorIds]);

    return {
        observations: usable.map((raw) => mapObservation(raw, taxaById)),
        total_results: data.total_results ?? 0,
        raw_count: data.results.length,
    };
}

async function fetchTaxaByIds(ids: number[]): Promise<Map<number, TaxonSummary>> {
    // Fetch in chunks to stay within URL length limits
    const chunks: number[][] = [];
    for (let i = 0; i < ids.length; i += TAXA_PER_REQUEST) {
        chunks.push(ids.slice(i, i + TAXA_PER_REQUEST));
    }
    const responses = await Promise.all(
        chunks.map((chunk) => {
            const params = new URLSearchParams({per_page: String(TAXA_PER_REQUEST)});
            chunk.forEach((id) => params.append("id[]", String(id)));
            // Ancestors are only used for display, so a failed chunk shouldn't fail the whole fetch
            return fetchResults<ApiTaxonResult>("taxa", params).catch(() => null);
        }),
    );
    const taxa = responses.flatMap((data) => data?.results ?? []).map(mapTaxon);
    return new Map(taxa.map((t) => [t.id, t]));
}

function mapTaxon(t: ApiTaxonResult): TaxonSummary {
    return {
        id: t.id,
        name: t.name,
        rank: t.rank ?? "",
        preferred_common_name: t.preferred_common_name && titleCaseName(t.preferred_common_name),
        ancestor_ids: t.ancestor_ids,
    };
}

/** Leaves out photos with all rights reserved, which an observation can have alongside licensed ones */
function licensedPhotos(raw: ApiObservationResult): ApiPhoto[] {
    return (raw.photos ?? []).filter((p) => p.license_code);
}

function mapPhoto(p: ApiPhoto, user: ApiObservationResult["user"]): Photo {
    let attribution = (p.attribution ?? "").replace(/^\(c\)/i, "©").replace(/ \(CC[^)]*\)$/, "");
    // For CC0 photos the API only says "no rights reserved", without naming the photographer
    if (p.license_code === "cc0") {
        attribution = [user?.name || user?.login, "no rights reserved"].filter(Boolean).join(", ");
    }
    return {
        id: p.id,
        url: p.url,
        attribution,
        license_code: p.license_code ?? "",
        user_login: user?.login,
    };
}

function mapObservation(raw: ApiObservationWithTaxon, taxaById: Map<number, TaxonSummary>): Observation {
    const ancestorIds = raw.taxon.ancestor_ids;
    return {
        id: raw.id,
        photos: licensedPhotos(raw).map((p) => mapPhoto(p, raw.user)),
        taxon: {
            ...mapTaxon(raw.taxon),
            ancestors: ancestorIds?.map((id) => taxaById.get(id)).filter((a): a is TaxonSummary => a != null),
        },
        user: raw.user ? {login: raw.user.login, name: raw.user.name ?? undefined} : undefined,
        place_guess: raw.place_guess,
        location: parseCoordinates(raw.location),
        observed_on_string: raw.observed_on_string,
        obscured: raw.obscured,
        public_positional_accuracy: raw.public_positional_accuracy,
    };
}

/** Parses the API's "lat,lng" location strings */
function parseCoordinates(location: string | undefined): Coordinates | undefined {
    const parts = location?.split(",").map(Number);
    if (parts?.length !== 2 || parts.some(isNaN)) {
        return undefined;
    }
    const [lat, lng] = parts;
    return {lat, lng};
}

/** Annotations are optional, so an observation passes unless it's explicitly annotated with a different value. */
function annotationIsUnsetOr(observation: ApiObservationResult, attributeId: number, valueId: number): boolean {
    const value = observation.annotations?.find((a) => a.controlled_attribute_id === attributeId)?.controlled_value_id;
    return value == null || value === valueId;
}
