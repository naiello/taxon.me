import {type Dispatch, type SetStateAction, useState} from "react";

import {MAX_RADIUS_KM, MIN_RADIUS_KM} from "../constants";
import type {MapSelection, MapSelectionMode} from "../types";
import {InteractiveMap} from "./InteractiveMap";
import {SegmentedControl} from "./SegmentedControl";

const SHAPE_OPTIONS = [
    {value: "circle", label: "Circle"},
    {value: "rectangle", label: "Rectangle"},
] as const;

const DRAW_OPTIONS = [
    {value: "draw", label: "Draw"},
    {value: "pan", label: "Pan"},
] as const;

interface Props {
    selection: MapSelection;
    onChange: Dispatch<SetStateAction<MapSelection>>;
}

export function MapAreaSelector({selection, onChange}: Props) {
    const [drawingEnabled, setDrawingEnabled] = useState(false);
    const [locating, setLocating] = useState(false);
    const [gpsError, setGpsError] = useState<string | null>(null);
    const {mode, radiusKm} = selection;

    const handleModeChange = (next: MapSelectionMode) => {
        onChange((prev) => ({...prev, mode: next}));
        setDrawingEnabled(next === "rectangle");
    };

    const handleGps = () => {
        if (!navigator.geolocation) {
            setGpsError("Geolocation is not supported by your browser");
            return;
        }

        setLocating(true);
        setGpsError(null);

        navigator.geolocation.getCurrentPosition(
            (position) => {
                const center = {lat: position.coords.latitude, lng: position.coords.longitude};
                onChange((prev) => ({...prev, mode: "circle", center}));
                setLocating(false);
            },
            (err) => {
                setGpsError(err.message);
                setLocating(false);
            },
            {enableHighAccuracy: false, timeout: 10000},
        );
    };

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
                <SegmentedControl options={SHAPE_OPTIONS} value={mode} onChange={handleModeChange} />
                <button
                    onClick={handleGps}
                    disabled={locating}
                    className="px-3 py-1.5 bg-neutral-700 hover:bg-neutral-600 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-colors cursor-pointer disabled:cursor-default"
                >
                    {locating ? "Locating..." : "Use My Location"}
                </button>
            </div>

            {gpsError && <p className="text-red-400 text-sm">{gpsError}</p>}

            {mode === "rectangle" ? (
                <div className="flex items-center gap-2">
                    <SegmentedControl
                        options={DRAW_OPTIONS}
                        value={drawingEnabled ? "draw" : "pan"}
                        onChange={(v) => setDrawingEnabled(v === "draw")}
                        activeClassName="bg-blue-600 text-white"
                    />
                    <span className="text-neutral-500 text-xs">
                        {drawingEnabled
                            ? "Drag to draw a rectangle"
                            : "Drag to move the map. Shift+drag to draw a rectangle"}
                    </span>
                </div>
            ) : (
                <p className="text-neutral-500 text-xs text-center">Click the map to set a center point</p>
            )}

            <InteractiveMap
                selection={selection}
                onChange={onChange}
                drawingEnabled={drawingEnabled}
                onDrawComplete={() => setDrawingEnabled(false)}
            />

            {mode === "circle" && (
                <div>
                    <label className="block text-sm text-neutral-400 mb-1">Radius: {radiusKm} km</label>
                    <input
                        type="range"
                        min={MIN_RADIUS_KM}
                        max={MAX_RADIUS_KM}
                        value={radiusKm}
                        onChange={(e) => onChange((prev) => ({...prev, radiusKm: Number(e.target.value)}))}
                        className="w-full"
                    />
                    <div className="flex justify-between text-xs text-neutral-500">
                        <span>{MIN_RADIUS_KM} km</span>
                        <span>{MAX_RADIUS_KM} km</span>
                    </div>
                </div>
            )}
        </div>
    );
}
