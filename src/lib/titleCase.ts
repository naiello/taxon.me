// Words that stay lowercase within a name, in the languages iNaturalist handles
const LOWERCASE_WORDS = new Set("a and atau con da dal dan de dei del des di du e in la o of on the u y à".split(" "));

/**
 * Capitalizes a common name the way iNaturalist's website does. The API returns names as they were entered, which is
 * sometimes in lowercase. Follows `titleCaseName` in
 * https://github.com/inaturalist/inaturalist/blob/main/app/assets/javascripts/ang/models/taxon.js.erb
 */
export function titleCaseName(name: string): string {
    const words = name.trim().split(/\s+/);
    return words
        .map((word, i) => {
            if (i > 0 && LOWERCASE_WORDS.has(word.toLowerCase())) {
                return word.toLowerCase();
            }
            if (i < words.length - 1) {
                return capitalize(word);
            }
            // Only the last word has each of its hyphenated parts capitalized, e.g. "Red-winged Blackbird" but
            // "Eastern Screech-Owl"
            if (word.startsWith("-")) {
                return word.toLowerCase();
            }
            return word
                .split("-")
                .map((part) => (LOWERCASE_WORDS.has(part.toLowerCase()) ? part.toLowerCase() : capitalize(part)))
                .join("-");
        })
        .join(" ");
}

/** Capitalizes the first letter, skipping punctuation and leading contractions, e.g. "d'Orbigny" */
function capitalize(word: string): string {
    return word.replace(/^(\p{Ll}['’](?=\p{L}))?\P{L}*\p{L}/u, (start) => {
        return start.slice(0, -1) + start.slice(-1).toUpperCase();
    });
}
