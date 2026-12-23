import type {GeoJsonObject} from "geojson";

export interface Photo {
    id: number;
    url: string;
    /** e.g. "© Someone, some rights reserved". Leaves out the name of a Creative Commons license. */
    attribution: string;
    /** e.g. "cc-by-nc" */
    license_code: string;
    /** iNaturalist handle of the photographer */
    user_login?: string;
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
export type Guess =
    | {result: "correct"; label: string}
    // A guess typed without picking a suggestion has no taxonIds until they're looked up
    | {result: "incorrect"; label: string; taxonIds: number[]}
    // A guess of one of the taxon's ancestors; ancestorIndex is its position in ancestor_ids
    | {result: "partial"; label: string; taxonId: number; ancestorIndex: number};

/** The player's progress on one quiz question */
export interface QuizRound {
    guesses: Guess[];
    /** Set once the round is over */
    outcome: GuessRoundOutcome | null;
}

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
    | {type: "gps"; lat: number; lng: number; radius: number; place_name?: string}
    | ({type: "bbox"} & BoundingBox)
    | {type: "worldwide"};

export interface SearchFilters {
    taxon_id?: number;
    users?: Pick<INaturalistUser, "id" | "login">[];
}

export type SearchParams = SearchArea & SearchFilters;

/** Roughly how much there is to see in a search */
export interface SearchCounts {
    observations: number;
    /** Missing if it couldn't be loaded */
    species?: number;
}

/** A quiz in progress, kept in local storage so it can be resumed later */
export interface SavedGame {
    searchParams: SearchParams;
    score: Score;
    /** Observations the player is done with, which leaves out the one in `currentQuestion` */
    seenIds: number[];
    /** Species of the last few observations in `seenIds`, most recent last. Missing from older saves. */
    recentSpeciesIds?: number[];
    /** The question being answered. Missing if the last one shown was finished, and from older saves. */
    currentQuestion?: {observation: Observation; round: QuizRound};
    /** Milliseconds since the epoch */
    lastPlayedAt: number;
}
