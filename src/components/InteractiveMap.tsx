import L from "leaflet";
import {type Dispatch, type SetStateAction, useEffect, useEffectEvent, useRef, useState} from "react";
import {Circle, MapContainer, Marker, Rectangle, useMap, useMapEvents} from "react-leaflet";

import {MAX_RADIUS_KM, MIN_RADIUS_KM} from "../constants";
import {BLUE, areaStyle, boundingBoxToLatLngBounds, circleBounds, dotIcon, latLngBoundsToBoundingBox} from "../lib/map";
import type {BoundingBox, Coordinates, MapSelection} from "../types";
import {Basemap} from "./Basemap";
import {FitBounds} from "./FitBounds";

interface InteractiveMapProps {
    selection: MapSelection;
    onChange: Dispatch<SetStateAction<MapSelection>>;
    drawingEnabled: boolean;
    onDrawComplete: () => void;
}

/** Drags shorter than this many pixels are treated as accidental taps/clicks */
const MIN_DRAW_DISTANCE_PX = 10;

const markerIcon = dotIcon(14);

function getContainerPoint(map: L.Map, clientX: number, clientY: number): L.Point {
    const rect = map.getContainer().getBoundingClientRect();
    return L.point(clientX - rect.left, clientY - rect.top);
}

function clientToLatLng(map: L.Map, clientX: number, clientY: number): L.LatLng {
    return map.containerPointToLatLng(getContainerPoint(map, clientX, clientY));
}

function CircleHandler({onCenterChange}: {onCenterChange: (c: Coordinates) => void}) {
    useMapEvents({
        click(e) {
            onCenterChange({lat: e.latlng.lat, lng: e.latlng.lng});
        },
    });
    return null;
}

function CircleResizeHandler({
    center,
    radiusKm,
    onRadiusChange,
}: {
    center: Coordinates;
    radiusKm: number;
    onRadiusChange: (r: number) => void;
}) {
    const map = useMap();
    const resizing = useRef(false);
    const circleRef = useRef<L.Circle | null>(null);

    const resizeTo = useEffectEvent((clientX: number, clientY: number) => {
        const distM = L.latLng(center).distanceTo(clientToLatLng(map, clientX, clientY));
        onRadiusChange(Math.max(MIN_RADIUS_KM, Math.min(MAX_RADIUS_KM, Math.round(distM / 1000))));
    });

    // Attach resize listeners to document so dragging outside the circle still works
    useEffect(() => {
        const onMouseMove = (e: MouseEvent) => {
            if (resizing.current) {
                resizeTo(e.clientX, e.clientY);
            }
        };
        const onTouchMove = (e: TouchEvent) => {
            if (resizing.current) {
                e.preventDefault();
                resizeTo(e.touches[0].clientX, e.touches[0].clientY);
            }
        };
        const endResize = () => {
            if (resizing.current) {
                resizing.current = false;
                map.dragging.enable();
            }
        };

        document.addEventListener("mousemove", onMouseMove);
        document.addEventListener("mouseup", endResize);
        document.addEventListener("touchmove", onTouchMove, {passive: false});
        document.addEventListener("touchend", endResize);

        return () => {
            document.removeEventListener("mousemove", onMouseMove);
            document.removeEventListener("mouseup", endResize);
            document.removeEventListener("touchmove", onTouchMove);
            document.removeEventListener("touchend", endResize);
        };
    }, [map]);

    // Attach native mousedown + touchstart to the SVG element to intercept before Leaflet's drag handler
    useEffect(() => {
        const el = circleRef.current?.getElement() as HTMLElement | undefined;
        if (!el) {
            return;
        }

        const startResize = (e: Event) => {
            e.preventDefault();
            e.stopPropagation();
            resizing.current = true;
            map.dragging.disable();
        };

        el.addEventListener("mousedown", startResize);
        el.addEventListener("touchstart", startResize, {passive: false});
        el.style.cursor = "ew-resize";
        return () => {
            el.removeEventListener("mousedown", startResize);
            el.removeEventListener("touchstart", startResize);
        };
    }, [map]);

    // Invisible wider stroke for easier grabbing
    return (
        <Circle
            ref={circleRef}
            center={center}
            radius={radiusKm * 1000}
            pathOptions={{color: "transparent", weight: 24, fill: false}}
        />
    );
}

function RectangleHandler({
    drawingEnabled,
    onBoundsChange,
    onDrawComplete,
}: {
    drawingEnabled: boolean;
    onBoundsChange: (b: BoundingBox) => void;
    onDrawComplete: () => void;
}) {
    const map = useMap();
    // Where the current drag started; null when not drawing
    const drawStart = useRef<L.LatLng | null>(null);
    const [preview, setPreview] = useState<L.LatLngBounds | null>(null);

    // Disable map dragging (including touch) while draw toggle is on
    useEffect(() => {
        if (drawingEnabled) {
            map.dragging.disable();
        } else {
            map.dragging.enable();
        }
        return () => {
            map.dragging.enable();
        };
    }, [drawingEnabled, map]);

    /** Returns whether a drawing was started */
    const startDraw = useEffectEvent((clientX: number, clientY: number, shiftKey: boolean): boolean => {
        if (!drawingEnabled && !shiftKey) {
            return false;
        }
        drawStart.current = clientToLatLng(map, clientX, clientY);
        if (!drawingEnabled) {
            // shift+drag: temporarily disable dragging
            map.dragging.disable();
        }
        setPreview(null);
        return true;
    });

    const moveDraw = useEffectEvent((clientX: number, clientY: number) => {
        if (drawStart.current) {
            setPreview(L.latLngBounds(drawStart.current, clientToLatLng(map, clientX, clientY)));
        }
    });

    const endDraw = useEffectEvent((clientX: number, clientY: number) => {
        const start = drawStart.current;
        if (!start) {
            return;
        }
        drawStart.current = null;
        // Re-enable dragging if it was a shift+drag (toggle wasn't on)
        if (!drawingEnabled) {
            map.dragging.enable();
        }

        const endPoint = getContainerPoint(map, clientX, clientY);
        if (map.latLngToContainerPoint(start).distanceTo(endPoint) < MIN_DRAW_DISTANCE_PX) {
            setPreview(null);
            return;
        }

        const bounds = L.latLngBounds(start, map.containerPointToLatLng(endPoint));
        setPreview(bounds);
        onBoundsChange(latLngBoundsToBoundingBox(bounds));
        onDrawComplete();
    });

    useEffect(() => {
        const container = map.getContainer();

        const onMouseDown = (e: MouseEvent) => {
            if (e.button === 0) {
                startDraw(e.clientX, e.clientY, e.shiftKey);
            }
        };
        const onMouseMove = (e: MouseEvent) => moveDraw(e.clientX, e.clientY);
        const onMouseUp = (e: MouseEvent) => endDraw(e.clientX, e.clientY);

        const onTouchStart = (e: TouchEvent) => {
            if (e.touches.length !== 1) {
                return;
            }
            const t = e.touches[0];
            if (startDraw(t.clientX, t.clientY, false)) {
                e.preventDefault();
            }
        };
        const onTouchMove = (e: TouchEvent) => {
            if (drawStart.current) {
                e.preventDefault();
                moveDraw(e.touches[0].clientX, e.touches[0].clientY);
            }
        };
        const onTouchEnd = (e: TouchEvent) => {
            if (drawStart.current) {
                endDraw(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
            }
        };

        container.addEventListener("mousedown", onMouseDown);
        container.addEventListener("mousemove", onMouseMove);
        container.addEventListener("mouseup", onMouseUp);
        container.addEventListener("touchstart", onTouchStart, {passive: false});
        container.addEventListener("touchmove", onTouchMove, {passive: false});
        container.addEventListener("touchend", onTouchEnd);

        return () => {
            container.removeEventListener("mousedown", onMouseDown);
            container.removeEventListener("mousemove", onMouseMove);
            container.removeEventListener("mouseup", onMouseUp);
            container.removeEventListener("touchstart", onTouchStart);
            container.removeEventListener("touchmove", onTouchMove);
            container.removeEventListener("touchend", onTouchEnd);
        };
    }, [map]);

    return preview && <Rectangle bounds={preview} pathOptions={areaStyle(BLUE)} />;
}

export function InteractiveMap({selection, onChange, drawingEnabled, onDrawComplete}: InteractiveMapProps) {
    const [mapReady, setMapReady] = useState(false);
    const {mode, center, radiusKm, bounds} = selection;
    const useCrosshair = mode === "circle" || drawingEnabled;

    return (
        <MapContainer
            center={center ?? [20, 0]}
            zoom={center ? 10 : 2}
            className="h-80 sm:h-96 w-full rounded-lg border border-neutral-700"
            style={{cursor: useCrosshair ? "crosshair" : undefined}}
            zoomControl={true}
            whenReady={() => setMapReady(true)}
        >
            <Basemap />

            {mapReady && mode === "circle" && (
                <CircleHandler onCenterChange={(c) => onChange((prev) => ({...prev, center: c}))} />
            )}
            {mapReady && mode === "rectangle" && (
                <RectangleHandler
                    drawingEnabled={drawingEnabled}
                    onBoundsChange={(b) => onChange((prev) => ({...prev, bounds: b}))}
                    onDrawComplete={onDrawComplete}
                />
            )}

            {mode === "circle" && center && (
                <>
                    <Marker position={center} icon={markerIcon} />
                    <Circle center={center} radius={radiusKm * 1000} pathOptions={areaStyle(BLUE)} />
                    <CircleResizeHandler
                        center={center}
                        radiusKm={radiusKm}
                        onRadiusChange={(r) => onChange((prev) => ({...prev, radiusKm: r}))}
                    />
                    {/* Only refit when the center moves, so resizing the circle doesn't zoom the map mid-drag */}
                    <FitBounds bounds={circleBounds(center, radiusKm * 1000)} fitKey={`${center.lat},${center.lng}`} />
                </>
            )}

            {mode === "rectangle" && bounds && (
                <>
                    <Rectangle bounds={boundingBoxToLatLngBounds(bounds)} pathOptions={areaStyle(BLUE)} />
                    <FitBounds bounds={boundingBoxToLatLngBounds(bounds)} />
                </>
            )}
        </MapContainer>
    );
}
