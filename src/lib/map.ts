import L from "leaflet";

import type {BoundingBox, Coordinates} from "../types";

export const BLUE = "#3b82f6";
export const GREEN = "#22c55e";
export const AMBER = "#f59e0b";

export const FIT_PADDING: L.PointTuple = [20, 20];

export function areaStyle(color: string): L.PathOptions {
    return {color, weight: 2, fillOpacity: 0.15};
}

export function dotIcon(size: number): L.DivIcon {
    return L.divIcon({
        className: "",
        html: `<div style="width:${size}px;height:${size}px;background:${BLUE};border:2px solid white;border-radius:50%;box-shadow:0 1px 3px rgba(0,0,0,0.4)"></div>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
    });
}

export function circleBounds(center: Coordinates, radiusM: number): L.LatLngBounds {
    return L.latLng(center).toBounds(radiusM * 2);
}

export function boundingBoxToLatLngBounds(bounds: BoundingBox): L.LatLngBounds {
    return L.latLngBounds([bounds.swlat, bounds.swlng], [bounds.nelat, bounds.nelng]);
}

export function latLngBoundsToBoundingBox(bounds: L.LatLngBounds): BoundingBox {
    const ne = bounds.getNorthEast();
    const sw = bounds.getSouthWest();
    return {nelat: ne.lat, nelng: ne.lng, swlat: sw.lat, swlng: sw.lng};
}
