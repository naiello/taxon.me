import type {GeoJsonObject} from "geojson";

export interface Photo {
    id: number;
    url: string;
    attribution: string;
}

export interface TaxonSummary {
    id: number;
    name: string;
    rank: string;
    preferred_common_name?: string;
    /** From the root down to and including the taxon itself */
    ancestor_ids?: number[];
}

export interface Taxon extends TaxonSummary {
    ancestors?: TaxonSummary[];
}

export type GuessRoundOutcome = "correct" | "partial" | "incorrect" | "skipped";
export type GuessResult = Exclude<GuessRoundOutcome, "skipped">;
export type Score = Record<GuessRoundOutcome, number>;
export type AppMode = "browse" | "quiz";

export interface ObservationUser {
    login: string;
    name?: string;
}

export interface Observation {
    id: number;
    photos: Photo[];
    taxon: Taxon;
    user?: ObservationUser;
    place_guess?: string;
    location?: Coordinates;
    observed_on_string?: string;
    obscured?: boolean;
    public_positional_accuracy?: number;
}

export interface Place {
    id: number;
    display_name: string;
    admin_level?: number;
    location?: Coordinates;
    geometry_geojson?: GeoJsonObject;
}

export interface INaturalistUser {
    id: number;
    login: string;
    name?: string;
    icon_url?: string;
    observations_count?: number;
}

export type MapSelectionMode = "circle" | "rectangle";

export interface Coordinates {
    lat: number;
    lng: number;
}

export interface BoundingBox {
    nelat: number;
    nelng: number;
    swlat: number;
    swlng: number;
}

export interface MapSelection {
    mode: MapSelectionMode;
    center: Coordinates | null;
    radiusKm: number;
    bounds: BoundingBox | null;
}

export type SearchArea =
    | {type: "place"; place_id: number; place_name: string}
    | {type: "gps"; lat: number; lng: number; radius: number}
    | ({type: "bbox"} & BoundingBox)
    | {type: "worldwide"};

export interface SearchFilters {
    taxon_id?: number;
    user_ids?: number[];
}

export type SearchParams = SearchArea & SearchFilters;
