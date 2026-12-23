import type {Taxon, TaxonSummary} from "../types";

/** Whether `text` is the taxon's full scientific or common name, ignoring case */
export function hasName(taxon: TaxonSummary, text: string): boolean {
    const name = text.toLowerCase().trim();
    return taxon.name.toLowerCase() === name || taxon.preferred_common_name?.toLowerCase() === name;
}

/** The species a taxon belongs to, e.g. for a subspecies. Taxa that aren't within a species count as their own. */
export function speciesId(taxon: Taxon): number {
    return taxon.ancestors?.find((a) => a.rank === "species")?.id ?? taxon.id;
}
