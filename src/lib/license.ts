export type LicenseElement = "by" | "nc" | "nd" | "sa" | "zero";

export interface CreativeCommonsLicense {
    /** e.g. "CC BY-NC" */
    name: string;
    /** The page describing its terms */
    url: string;
    /** The conditions it's made up of, each of which has its own icon */
    elements: LicenseElement[];
}

/** Looks up one of iNaturalist's license codes, e.g. "cc-by-nc". Returns undefined if it's not a CC license. */
export function creativeCommonsLicense(code: string | undefined): CreativeCommonsLicense | undefined {
    if (code === "cc0") {
        return {name: "CC0", url: "https://creativecommons.org/publicdomain/zero/1.0/", elements: ["zero"]};
    }
    const terms = code?.match(/^cc-(by(?:-nc)?(?:-nd|-sa)?)$/)?.[1];
    return terms
        ? {
              name: `CC ${terms.toUpperCase()}`,
              url: `https://creativecommons.org/licenses/${terms}/4.0/`,
              elements: terms.split("-") as LicenseElement[],
          }
        : undefined;
}
