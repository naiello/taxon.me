import {useEffect, useState} from "react";

import {type HintId, loadSeenHints, markHintSeen} from "../lib/hints";

/**
 * Picks which hint to show, if any, so that there's only ever one at a time and each is shown once per player.
 *
 * @param relevant Hints that apply to what's currently on screen, most important first
 */
export function useHints(relevant: HintId[]) {
    // Hints seen before now, or dismissed since. One that's still open is only recorded in storage.
    const [seen, setSeen] = useState(loadSeenHints);
    const activeHint = relevant.find((id) => !seen.includes(id)) ?? null;

    // Recorded on showing rather than on dismissal, so a hint that's ignored doesn't come back
    useEffect(() => {
        if (activeHint) {
            markHintSeen(activeHint);
        }
    }, [activeHint]);

    const dismissHint = () => {
        if (activeHint) {
            setSeen((prev) => [...prev, activeHint]);
        }
    };

    return {activeHint, dismissHint};
}
