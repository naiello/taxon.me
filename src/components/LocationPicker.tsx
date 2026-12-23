import {useState} from "react";

import {DEFAULT_RADIUS_KM, TAXON_OPTIONS} from "../constants";
import {clearSavedGame, loadSavedGame} from "../lib/savedGame";
import type {AppMode, INaturalistUser, MapSelection, Place, SavedGame, SearchArea, SearchParams} from "../types";
import {AboutButton, AboutModal} from "./AboutModal";
import {LocationMap} from "./LocationMap";
import {MapAreaSelector} from "./MapAreaSelector";
import {PlaceSearch} from "./PlaceSearch";
import {ResumeBanner} from "./ResumeBanner";
import {SearchCount} from "./SearchCount";
import {SegmentedControl} from "./SegmentedControl";
import {UserAutocomplete} from "./UserAutocomplete";

type Tab = "search" | "map" | "worldwide";

const TAB_OPTIONS = [
    {value: "search", label: "Search Place"},
    {value: "map", label: "Map"},
    {value: "worldwide", label: "Worldwide"},
] as const;

const APP_MODE_OPTIONS = [
    {value: "quiz", label: "Quiz"},
    {value: "browse", label: "Browse"},
] as const;

const APP_MODE_TEXT: Record<AppMode, {description: string; startLabel: string}> = {
    quiz: {description: "Practice species identification", startLabel: "Start Quiz"},
    browse: {description: "Browse observations freely", startLabel: "Browse Observations"},
};

const INITIAL_MAP_SELECTION: MapSelection = {
    mode: "circle",
    center: null,
    radiusKm: DEFAULT_RADIUS_KM,
    bounds: null,
};

/** The area to search, or null if the current tab doesn't have a complete selection yet */
function getSearchArea(tab: Tab, place: Place | null, map: MapSelection): SearchArea | null {
    switch (tab) {
        case "worldwide":
            return {type: "worldwide"};
        case "search":
            if (place?.geometry_geojson) {
                return {type: "place", place_id: place.id, place_name: place.display_name};
            }
            // Places without a boundary are searched as a circle around their location
            return place?.location
                ? {type: "gps", ...place.location, radius: DEFAULT_RADIUS_KM, place_name: place.display_name}
                : null;
        case "map":
            if (map.mode === "circle") {
                return map.center && {type: "gps", ...map.center, radius: map.radiusKm};
            }
            return map.bounds && {type: "bbox", ...map.bounds};
    }
}

interface Props {
    onSelect: (params: SearchParams, mode: AppMode) => void;
    onResume: (game: SavedGame) => void;
}

export function LocationPicker({onSelect, onResume}: Props) {
    const [savedGame, setSavedGame] = useState(loadSavedGame);
    const [tab, setTab] = useState<Tab>("search");
    const [selectedPlace, setSelectedPlace] = useState<Place | null>(null);
    const [mapSelection, setMapSelection] = useState(INITIAL_MAP_SELECTION);
    const [taxonId, setTaxonId] = useState<number | undefined>(undefined);
    const [selectedUsers, setSelectedUsers] = useState<INaturalistUser[]>([]);
    const [appMode, setAppMode] = useState<AppMode>("quiz");
    const [showAbout, setShowAbout] = useState(false);

    const area = getSearchArea(tab, selectedPlace, mapSelection);

    const searchParams: SearchParams | null = area && {
        ...area,
        taxon_id: taxonId,
        users: selectedUsers.map(({id, login}) => ({id, login})),
    };

    const handleSubmit = () => {
        if (searchParams) {
            onSelect(searchParams, appMode);
        }
    };

    const handleDismissSavedGame = () => {
        clearSavedGame();
        setSavedGame(null);
    };

    return (
        <div className="flex flex-col items-center w-full h-full overflow-y-auto px-5 py-8 md:justify-center-safe">
            <h1 className="text-3xl font-bold mb-2">taxon.me</h1>
            <p className="text-neutral-400 mb-8 text-center">Test your knowledge of your local ecosystem</p>

            {savedGame && (
                <ResumeBanner
                    game={savedGame}
                    onResume={() => onResume(savedGame)}
                    onDismiss={handleDismissSavedGame}
                />
            )}

            <SegmentedControl options={TAB_OPTIONS} value={tab} onChange={setTab} size="lg" className="mb-6" />

            <div className="w-full max-w-md">
                {tab === "worldwide" && <p className="text-neutral-400 text-center">Observations from anywhere</p>}
                {tab === "search" && <PlaceSearch selectedPlace={selectedPlace} onSelect={setSelectedPlace} />}
                {tab === "map" && <MapAreaSelector selection={mapSelection} onChange={setMapSelection} />}
            </div>

            {/* Hidden while the About modal is open, since the map would otherwise render above it on mobile */}
            {!showAbout && tab === "search" && selectedPlace && (
                <div className="w-full max-w-md mt-4">
                    <LocationMap place={selectedPlace} />
                </div>
            )}

            <div className="w-full max-w-md mt-6">
                <p className="text-sm text-neutral-400 mb-2">Mode</p>
                <div className="flex items-center gap-3">
                    <SegmentedControl
                        options={APP_MODE_OPTIONS}
                        value={appMode}
                        onChange={setAppMode}
                        size="md"
                        className="shrink-0"
                    />
                    <p className="text-sm text-neutral-400">{APP_MODE_TEXT[appMode].description}</p>
                </div>
            </div>

            <div className="w-full max-w-md mt-4">
                <p className="text-sm text-neutral-400 mb-2">Filter by group</p>
                <div className="flex flex-wrap gap-2">
                    {TAXON_OPTIONS.map((opt) => (
                        <button
                            key={opt.label}
                            onClick={() => setTaxonId(opt.taxon_id)}
                            className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors cursor-pointer ${
                                taxonId === opt.taxon_id
                                    ? "bg-neutral-600 text-white"
                                    : "bg-neutral-800 text-neutral-400 hover:text-white hover:bg-neutral-700"
                            }`}
                        >
                            {opt.label}
                        </button>
                    ))}
                </div>
            </div>

            <div className="w-full max-w-md mt-4">
                <p className="text-sm text-neutral-400 mb-2">Filter by observer</p>
                <UserAutocomplete selectedUsers={selectedUsers} onChange={setSelectedUsers} />
            </div>

            <div className="w-full max-w-md mt-6">
                <SearchCount searchParams={searchParams} />
                <button
                    onClick={handleSubmit}
                    disabled={!searchParams}
                    className="w-full px-6 py-3 bg-green-700 hover:bg-green-600 disabled:bg-neutral-700 disabled:text-neutral-500 text-white rounded-lg font-medium text-base transition-colors cursor-pointer disabled:cursor-default"
                >
                    {APP_MODE_TEXT[appMode].startLabel}
                </button>
            </div>

            <div className="w-full max-w-md mt-2 flex justify-end">
                <AboutButton onClick={() => setShowAbout(true)} />
            </div>

            {showAbout && <AboutModal onClose={() => setShowAbout(false)} />}
        </div>
    );
}
