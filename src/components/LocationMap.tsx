import L from "leaflet";
import {useMemo} from "react";
import {Circle, GeoJSON, MapContainer} from "react-leaflet";

import {DEFAULT_RADIUS_KM} from "../constants";
import {BLUE, GREEN, areaStyle, circleBounds} from "../lib/map";
import type {Place} from "../types";
import {Basemap} from "./Basemap";
import {FitBounds} from "./FitBounds";

interface Props {
    place: Place;
}

/** Preview of a place: its boundary if it has one, otherwise a default-radius circle around its location */
export function LocationMap({place}: Props) {
    const {geometry_geojson: geojson, location} = place;
    const geojsonBounds = useMemo(() => (geojson ? L.geoJSON(geojson).getBounds() : undefined), [geojson]);
    const radiusM = DEFAULT_RADIUS_KM * 1000;

    let bounds: L.LatLngBounds | undefined;
    if (geojsonBounds?.isValid()) {
        bounds = geojsonBounds;
    } else if (location) {
        bounds = circleBounds(location, radiusM);
    }

    return (
        <MapContainer
            center={location ?? [0, 0]}
            zoom={4}
            className="h-72 w-full rounded-lg border border-neutral-700"
            zoomControl={false}
        >
            <Basemap />
            {geojson ? (
                <GeoJSON key={place.id} data={geojson} style={areaStyle(GREEN)} />
            ) : (
                location && <Circle center={location} radius={radiusM} pathOptions={areaStyle(BLUE)} />
            )}
            {bounds && <FitBounds bounds={bounds} />}
        </MapContainer>
    );
}
