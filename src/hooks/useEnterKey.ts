import {useEffect, useEffectEvent} from "react";

/** Calls the handler when enter is pressed anywhere on the page, unless something focused has its own use for it */
export function useEnterKey(onEnter: () => void, enabled = true) {
    const handleKeyDown = useEffectEvent((e: KeyboardEvent) => {
        // A key press that was already handled can still end up here, and holding the key down repeats it
        if (e.key !== "Enter" || e.defaultPrevented || e.repeat) {
            return;
        }
        // Leave enter to do its usual job on a focused link, button, or input
        if (e.target instanceof Element && e.target.closest("a, button, input")) {
            return;
        }
        e.preventDefault();
        onEnter();
    });

    useEffect(() => {
        if (!enabled) {
            return;
        }
        const onKeyDown = (e: KeyboardEvent) => handleKeyDown(e);
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [enabled]);
}
