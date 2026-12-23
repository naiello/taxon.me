import {TAXON_OPTIONS} from "../constants";
import type {SearchArea, SearchFilters} from "../types";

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

interface FilterDescription {
    label: string;
    /** Set when the filter is a user */
    login?: string;
}

/** Labels for the filters the user chose, leaving out any that weren't set */
export function describeFilters({taxon_id, users = []}: SearchFilters): FilterDescription[] {
    const group = taxon_id == null ? undefined : TAXON_OPTIONS.find((opt) => opt.taxon_id === taxon_id);
    return [...(group ? [{label: group.label}] : []), ...users.map((u) => ({label: `@${u.login}`, login: u.login}))];
}
