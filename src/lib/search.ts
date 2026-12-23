import type {SearchArea} from "../types";

export function describeSearchArea(area: SearchArea): string {
    switch (area.type) {
        case "place":
            return area.place_name;
        case "gps":
            return `${area.place_name ?? `${area.lat.toFixed(3)}, ${area.lng.toFixed(3)}`} (${area.radius} km)`;
        case "bbox":
            return "Map area";
        case "worldwide":
            return "Worldwide";
    }
}
