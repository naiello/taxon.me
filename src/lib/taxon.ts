import type {TaxonSummary} from "../types";

/** Whether `text` is the taxon's full scientific or common name, ignoring case */
export function hasName(taxon: TaxonSummary, text: string): boolean {
    const name = text.toLowerCase().trim();
    return taxon.name.toLowerCase() === name || taxon.preferred_common_name?.toLowerCase() === name;
}
