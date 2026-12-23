import {type RefObject, useEffect, useEffectEvent} from "react";

export function useClickOutside(ref: RefObject<HTMLElement | null>, onClickOutside: () => void) {
    const handleMouseDown = useEffectEvent((e: MouseEvent) => {
        if (ref.current && !ref.current.contains(e.target as Node)) {
            onClickOutside();
        }
    });

    useEffect(() => {
        const listener = (e: MouseEvent) => handleMouseDown(e);
        document.addEventListener("mousedown", listener);
        return () => document.removeEventListener("mousedown", listener);
    }, []);
}
