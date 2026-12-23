import {type ReactNode, type RefObject, useEffect, useEffectEvent, useLayoutEffect, useRef} from "react";
import {createPortal} from "react-dom";

import {isDesktop} from "../lib/media";

/** "side" is whichever of left and right has more room. Both fall back to "above" when there isn't enough. */
type Placement = "above" | "below" | "left" | "right" | "side";

/** Space between the tooltip and what it points to */
const GAP_PX = 14;
const VIEWPORT_MARGIN_PX = 8;
const POINTER_SIZE_PX = 12;

function clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(value, max));
}

interface Props {
    /** The element to point to */
    anchorRef: RefObject<HTMLElement | null>;
    placement: Placement;
    desktopPlacement?: Placement;
    onDismiss: () => void;
    children: ReactNode;
}

/**
 * A dismissable callout pointing to another element. Rendered outside of the page layout so that it isn't clipped by
 * scrolling containers. Must come after its anchor in the tree, so that the anchor is mounted first.
 */
export function HintTooltip({anchorRef, placement, desktopPlacement = placement, onDismiss, children}: Props) {
    const tooltipRef = useRef<HTMLDivElement>(null);
    const pointerRef = useRef<HTMLDivElement>(null);

    const updatePosition = useEffectEvent(() => {
        const tooltip = tooltipRef.current;
        const pointer = pointerRef.current;
        if (!anchorRef.current || !tooltip || !pointer) {
            return;
        }
        const anchor = anchorRef.current.getBoundingClientRect();
        const centerX = anchor.left + anchor.width / 2;
        const centerY = anchor.top + anchor.height / 2;
        const {offsetWidth: width, offsetHeight: height} = tooltip;

        let left = centerX - width / 2;
        let top = centerY - height / 2;
        /** Clockwise from pointing up */
        let pointerAngle: number;
        let side = isDesktop() ? desktopPlacement : placement;
        if (side === "side") {
            side = centerX > window.innerWidth / 2 ? "left" : "right";
        }
        const sideRoom = side === "left" ? anchor.left : window.innerWidth - anchor.right;
        if ((side === "left" || side === "right") && sideRoom < width + GAP_PX + VIEWPORT_MARGIN_PX) {
            side = "above";
        }
        if (side === "above") {
            top = anchor.top - GAP_PX - height;
            pointerAngle = 180;
        } else if (side === "below") {
            top = anchor.bottom + GAP_PX;
            pointerAngle = 0;
        } else if (side === "left") {
            left = anchor.left - GAP_PX - width;
            pointerAngle = 90;
        } else {
            left = anchor.right + GAP_PX;
            pointerAngle = 270;
        }
        left = clamp(left, VIEWPORT_MARGIN_PX, window.innerWidth - width - VIEWPORT_MARGIN_PX);
        top = clamp(top, VIEWPORT_MARGIN_PX, window.innerHeight - height - VIEWPORT_MARGIN_PX);
        tooltip.style.left = `${left}px`;
        tooltip.style.top = `${top}px`;

        // The pointer is a square turned on its corner, centered on the tooltip's edge nearest to the anchor. The inner
        // half blends into the tooltip, covering its border, and the outer half continues the border around the tip.
        const {clientLeft: border, clientWidth: innerWidth, clientHeight: innerHeight} = tooltip;
        pointer.style.left = `${clamp(centerX - left - border, 0, innerWidth) - POINTER_SIZE_PX / 2}px`;
        pointer.style.top = `${clamp(centerY - top - border, 0, innerHeight) - POINTER_SIZE_PX / 2}px`;
        pointer.style.transform = `rotate(${pointerAngle + 45}deg)`;
    });

    // Anything that moves the anchor, other than scrolling and resizing, re-renders this along with it
    useLayoutEffect(() => {
        updatePosition();
    });

    const handleKeyDown = useEffectEvent((e: KeyboardEvent) => {
        if (e.key === "Escape") {
            onDismiss();
        }
    });

    useEffect(() => {
        const onMove = () => updatePosition();
        const onKeyDown = (e: KeyboardEvent) => handleKeyDown(e);
        window.addEventListener("resize", onMove);
        // Scroll events don't bubble, so capture them to hear about any scrolling container
        window.addEventListener("scroll", onMove, true);
        document.addEventListener("keydown", onKeyDown);
        return () => {
            window.removeEventListener("resize", onMove);
            window.removeEventListener("scroll", onMove, true);
            document.removeEventListener("keydown", onKeyDown);
        };
    }, []);

    return createPortal(
        // Below the autocomplete dropdown and modals
        <div
            ref={tooltipRef}
            role="status"
            aria-label="Hint"
            className="fixed z-[999] w-72 max-w-[calc(100vw-5rem)] p-3 bg-blue-950 border border-blue-600 rounded-lg shadow-xl text-sm text-neutral-100"
        >
            <div
                ref={pointerRef}
                className="absolute bg-blue-950 border-t border-l border-blue-600"
                style={{width: POINTER_SIZE_PX, height: POINTER_SIZE_PX, zIndex: -1}}
            />
            {children}
            <div className="mt-2 flex justify-end">
                <button
                    onClick={onDismiss}
                    className="px-3 py-1.5 bg-blue-700 hover:bg-blue-600 text-white rounded-md font-medium transition-colors cursor-pointer"
                >
                    Got it
                </button>
            </div>
        </div>,
        document.body,
    );
}
