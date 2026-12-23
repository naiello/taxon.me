import {type Dispatch, type SetStateAction, useRef, useState} from "react";

import {HINT_HIGHLIGHT_CLASS, MAX_RADIUS_KM, MIN_RADIUS_KM} from "../constants";
import {useHints} from "../hooks/useHints";
import type {MapSelection, MapSelectionMode} from "../types";
import {HintTooltip} from "./HintTooltip";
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
    const shapeRef = useRef<HTMLDivElement>(null);
    const drawToggleRef = useRef<HTMLDivElement>(null);
    const radiusRef = useRef<HTMLDivElement>(null);
    const {mode, center, radiusKm} = selection;

    const {activeHint, dismissHint} = useHints([
        mode === "rectangle" ? "map-rectangle" : center ? "map-radius" : "map-circle",
    ]);

    /** For changes made with the controls that hints explain, which the player no longer needs once they've used them */
    const handleChange: typeof onChange = (action) => {
        onChange(action);
        dismissHint();
    };

    const handleModeChange = (next: MapSelectionMode) => {
        handleChange((prev) => ({...prev, mode: next}));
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
                <div ref={shapeRef} className={`rounded-lg ${activeHint === "map-circle" ? HINT_HIGHLIGHT_CLASS : ""}`}>
                    <SegmentedControl options={SHAPE_OPTIONS} value={mode} onChange={handleModeChange} />
                </div>
                <button
                    onClick={handleGps}
                    disabled={locating}
                    className="px-3 py-1.5 bg-neutral-700 hover:bg-neutral-600 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-colors cursor-pointer disabled:cursor-default"
                >
                    {locating ? "Locating..." : "Use My Location"}
                </button>
            </div>

            {gpsError && <p className="text-red-400 text-sm">{gpsError}</p>}

            {mode === "rectangle" && (
                <div className="flex items-center gap-2">
                    <div
                        ref={drawToggleRef}
                        className={`rounded-lg ${activeHint === "map-rectangle" ? HINT_HIGHLIGHT_CLASS : ""}`}
                    >
                        <SegmentedControl
                            options={DRAW_OPTIONS}
                            value={drawingEnabled ? "draw" : "pan"}
                            onChange={(v) => {
                                setDrawingEnabled(v === "draw");
                                dismissHint();
                            }}
                            activeClassName="bg-blue-600 text-white"
                        />
                    </div>
                    <span className="text-neutral-500 text-xs">
                        {drawingEnabled
                            ? "Drag to draw a rectangle"
                            : "Drag to move the map. Shift+drag to draw a rectangle"}
                    </span>
                </div>
            )}

            {mode === "circle" && (
                <div
                    ref={radiusRef}
                    className={`rounded-sm ${
                        activeHint === "map-radius" ? `ring-offset-4 ring-offset-[#111] ${HINT_HIGHLIGHT_CLASS}` : ""
                    }`}
                >
                    <label className="block text-sm text-neutral-400 mb-1">Radius: {radiusKm} km</label>
                    <input
                        aria-label="Radius"
                        type="range"
                        min={MIN_RADIUS_KM}
                        max={MAX_RADIUS_KM}
                        value={radiusKm}
                        onChange={(e) => handleChange((prev) => ({...prev, radiusKm: Number(e.target.value)}))}
                        className="w-full"
                    />
                    <div className="flex justify-between text-xs text-neutral-500">
                        <span>{MIN_RADIUS_KM} km</span>
                        <span>{MAX_RADIUS_KM} km</span>
                    </div>
                </div>
            )}

            {mode === "circle" && (
                <p className="text-neutral-500 text-xs text-center">Click the map to set a center point</p>
            )}

            {/* Isolated so that the map's own controls don't show through hints */}
            <div className="isolate">
                <InteractiveMap
                    selection={selection}
                    onChange={handleChange}
                    drawingEnabled={drawingEnabled}
                    onDrawComplete={() => setDrawingEnabled(false)}
                />
            </div>

            {activeHint === "map-circle" && (
                <HintTooltip
                    key="map-circle"
                    anchorRef={shapeRef}
                    placement="above"
                    desktopPlacement="left"
                    onDismiss={dismissHint}
                >
                    <p>
                        <strong>Circle</strong> searches around a point: click or tap the map to place its center. To
                        draw a box instead, switch to <strong>Rectangle</strong>.
                    </p>
                </HintTooltip>
            )}
            {activeHint === "map-radius" && (
                <HintTooltip
                    key="map-radius"
                    anchorRef={radiusRef}
                    placement="above"
                    desktopPlacement="left"
                    onDismiss={dismissHint}
                >
                    <p>
                        Use this slider to resize the circle, or drag the circle’s edge on the map. Click or tap
                        elsewhere on the map to move it.
                    </p>
                </HintTooltip>
            )}
            {activeHint === "map-rectangle" && (
                <HintTooltip
                    key="map-rectangle"
                    anchorRef={drawToggleRef}
                    placement="above"
                    desktopPlacement="left"
                    onDismiss={dismissHint}
                >
                    <p>
                        With <strong>Draw</strong> on, drag across the map to draw a rectangle. Switch to{" "}
                        <strong>Pan</strong> to move the map, then back to <strong>Draw</strong> to start a new one.
                    </p>
                </HintTooltip>
            )}
        </div>
    );
}
