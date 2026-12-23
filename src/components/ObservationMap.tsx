import L from "leaflet";
import {Circle, MapContainer, Marker} from "react-leaflet";

import {AMBER, areaStyle, circleBounds, dotIcon} from "../lib/map";
import type {Observation} from "../types";
import {Basemap} from "./Basemap";
import {FitBounds} from "./FitBounds";

const DEFAULT_ZOOM = 11;
const markerIcon = dotIcon(12);

interface Props {
    observation: Observation;
    className?: string;
}

export function ObservationMap({observation, className}: Props) {
    const coords = observation.location;
    if (!coords) {
        return null;
    }

    // Obscured observations show the area they could be in; others get a precise marker
    const accuracyM = observation.obscured ? observation.public_positional_accuracy : undefined;

    return (
        <MapContainer
            center={coords}
            zoom={DEFAULT_ZOOM}
            className={className ?? "h-48 w-full rounded-lg border border-neutral-700"}
            zoomControl={false}
        >
            <Basemap />
            {accuracyM ? (
                <Circle center={coords} radius={accuracyM} pathOptions={areaStyle(AMBER)} />
            ) : (
                <Marker position={coords} icon={markerIcon} />
            )}
            <FitBounds
                bounds={accuracyM ? circleBounds(coords, accuracyM) : L.latLngBounds(coords, coords)}
                maxZoom={accuracyM ? undefined : DEFAULT_ZOOM}
                refitOnResize
            />
        </MapContainer>
    );
}
