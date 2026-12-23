import type {LatLngBounds} from "leaflet";
import {useEffect, useEffectEvent} from "react";
import {useMap} from "react-leaflet";

import {FIT_PADDING} from "../lib/map";

interface Props {
    bounds: LatLngBounds;
    /** The map is only refit when this changes. Defaults to the bounds themselves. */
    fitKey?: string;
    maxZoom?: number;
    /** Also refit whenever the map container is resized, e.g. when it's revealed after being hidden */
    refitOnResize?: boolean;
}

export function FitBounds({bounds, fitKey = bounds.toBBoxString(), maxZoom, refitOnResize = false}: Props) {
    const map = useMap();

    const fit = useEffectEvent(() => {
        // A hidden (0x0) map yields a NaN zoom from fitBounds; refitOnResize re-fits once it's visible.
        const size = map.getSize();
        if (size.x === 0 || size.y === 0) {
            return;
        }
        map.fitBounds(bounds, {padding: FIT_PADDING, maxZoom});
    });

    useEffect(() => {
        fit();
    }, [fitKey]);

    useEffect(() => {
        if (!refitOnResize) {
            return;
        }
        const observer = new ResizeObserver(() => {
            map.invalidateSize();
            fit();
        });
        observer.observe(map.getContainer());
        return () => observer.disconnect();
    }, [map, refitOnResize]);

    return null;
}
