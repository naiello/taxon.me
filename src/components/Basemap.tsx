import type {ZoomAnimEvent} from "leaflet";
import {Map as MaplibreMap, setWorkerUrl} from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import "maplibre-gl/dist/maplibre-gl.css";
import {useEffect} from "react";
import {useMap} from "react-leaflet";

// MapLibre locates its worker relative to its own module URL, which breaks once Vite bundles it.
// Without the worker, vector tiles never load and only the low-zoom raster relief layer renders.
setWorkerUrl(workerUrl);

const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
const ATTRIBUTION =
    '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> ' +
    '<a href="https://www.openmaptiles.org/" target="_blank">&copy; OpenMapTiles</a> ' +
    'Data from <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>';

// Leaflet's zoom levels assume 256px tiles; MapLibre's assume 512px, so they're offset by one.
const ZOOM_OFFSET = 1;
// Matches Leaflet's CSS zoom transition, so the basemap animates in step with overlays.
const ZOOM_ANIMATION_MS = 250;

// Vector basemap from OpenFreeMap. MapLibre renders into its own element beneath Leaflet's panes
// and mirrors the Leaflet view; Leaflet keeps handling all interaction.
export function Basemap() {
    const map = useMap();

    useEffect(() => {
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
        map.attributionControl?.addAttribution(ATTRIBUTION);

        return () => {
            map.off("move", syncView);
            map.off("zoomanim", animateZoom);
            map.attributionControl?.removeAttribution(ATTRIBUTION);
            glMap.remove();
            container.remove();
        };
    }, [map]);

    return null;
}
