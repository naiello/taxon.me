import type {Map as LeafletMap, ZoomAnimEvent} from "leaflet";
import {Map as MaplibreMap, prewarm, setWorkerUrl} from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import "maplibre-gl/dist/maplibre-gl.css";
import {useEffect, useState} from "react";
import {useMap} from "react-leaflet";

// MapLibre locates its worker relative to its own module URL, which breaks once Vite bundles it.
// Without the worker, vector tiles never load and only the low-zoom raster relief layer renders.
setWorkerUrl(workerUrl);

const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
const TILE_INDEX_URL = "https://tiles.openfreemap.org/planet";
const ATTRIBUTION =
    '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> ' +
    '<a href="https://www.openmaptiles.org/" target="_blank">&copy; OpenMapTiles</a> ' +
    'Data from <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>';

// Leaflet's zoom levels assume 256px tiles; MapLibre's assume 512px, so they're offset by one.
const ZOOM_OFFSET = 1;
// Matches Leaflet's CSS zoom transition, so the basemap animates in step with overlays.
const ZOOM_ANIMATION_MS = 250;

// Get what every map needs ahead of time, so the first one shows sooner: start the workers, and put the style and
// the tile index it refers to in the browser's cache. If a request fails, the map just makes it again itself.
prewarm();
for (const url of [STYLE_URL, TILE_INDEX_URL]) {
    fetch(url).catch(() => {});
}

// Vector basemap from OpenFreeMap. MapLibre renders into its own element beneath Leaflet's panes
// and mirrors the Leaflet view; Leaflet keeps handling all interaction.
export function Basemap() {
    const map = useMap();
    const [loading, setLoading] = useState(true);

    // Only render while on (or near) the screen. Each MapLibre map holds a WebGL context, and browsers discard the
    // oldest ones past a limit of about 16, which the browse feed's many cards would otherwise exceed.
    useEffect(() => {
        let removeGlMap: (() => void) | undefined;

        const observer = new IntersectionObserver(
            (entries) => {
                const visible = entries[entries.length - 1].isIntersecting;
                if (visible && !removeGlMap) {
                    setLoading(true);
                    removeGlMap = addGlMap(map, () => setLoading(false));
                } else if (!visible && removeGlMap) {
                    removeGlMap();
                    removeGlMap = undefined;
                }
            },
            // Start loading the next card's map before it's scrolled into view, in browsers that support this
            {scrollMargin: "100%"} as IntersectionObserverInit,
        );
        observer.observe(map.getContainer());
        map.attributionControl?.addAttribution(ATTRIBUTION);

        return () => {
            observer.disconnect();
            removeGlMap?.();
            map.attributionControl?.removeAttribution(ATTRIBUTION);
        };
    }, [map]);

    return (
        loading && (
            <div
                role="status"
                aria-label="Loading map"
                className="map-loading absolute inset-0 z-[401] flex items-center justify-center pointer-events-none"
            >
                <div className="w-10 h-10 rounded-full border-4 border-neutral-400 border-t-blue-500 animate-spin" />
            </div>
        )
    );
}

/** Adds a MapLibre map beneath a Leaflet one, returning a function to remove it */
function addGlMap(map: LeafletMap, onLoaded: () => void): () => void {
    const container = document.createElement("div");
    Object.assign(container.style, {position: "absolute", inset: "0", pointerEvents: "none"});
    map.getContainer().prepend(container);

    const center = map.getCenter();
    const glMap = new MaplibreMap({
        container,
        style: STYLE_URL,
        center: [center.lng, center.lat],
        zoom: map.getZoom() - ZOOM_OFFSET,
        interactive: false,
        attributionControl: false,
    });
    glMap.once("load", onLoaded);
    // "load" never fires if the style can't be fetched, so don't leave the spinner going forever
    glMap.on("error", (e) => {
        console.error(e.error);
        onLoaded();
    });

    const syncView = () => {
        const {lng, lat} = map.getCenter();
        glMap.jumpTo({center: [lng, lat], zoom: map.getZoom() - ZOOM_OFFSET});
    };
    const animateZoom = (e: ZoomAnimEvent) => {
        glMap.easeTo({
            center: [e.center.lng, e.center.lat],
            zoom: e.zoom - ZOOM_OFFSET,
            duration: ZOOM_ANIMATION_MS,
        });
    };

    map.on("move", syncView);
    map.on("zoomanim", animateZoom);

    return () => {
        map.off("move", syncView);
        map.off("zoomanim", animateZoom);
        glMap.remove();
        container.remove();
    };
}
