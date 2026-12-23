import {useEffect, useRef, useState} from "react";

import {userUrl} from "../api/inaturalist";
import {useClickOutside} from "../hooks/useClickOutside";
import {creativeCommonsLicense} from "../lib/license";
import type {Photo} from "../types";
import {ExternalLink} from "./ExternalLink";
import {CopyrightIcon, CreativeCommonsIcon} from "./icons";

interface Props {
    photo: Photo;
    className?: string;
}

/**
 * An icon for the photo's license. Hovering over or clicking it credits the photographer, linking to their profile, and
 * states the license, linking to its terms if it's a Creative Commons one.
 */
export function PhotoLicense({photo, className = ""}: Props) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [hovered, setHovered] = useState(false);
    /** Clicking keeps the details open without hovering, which touchscreens can't do */
    const [pinned, setPinned] = useState(false);
    const open = hovered || pinned;

    useClickOutside(containerRef, () => setPinned(false));

    useEffect(() => {
        if (!open) {
            return;
        }
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                setHovered(false);
                setPinned(false);
            }
        };
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [open]);

    if (!photo.attribution) {
        return null;
    }
    const license = creativeCommonsLicense(photo.license_code);
    const Icon = license ? CreativeCommonsIcon : CopyrightIcon;

    return (
        <div
            ref={containerRef}
            // Taps also send enter events, which would open the details just before the click toggles them
            onPointerEnter={(e) => setHovered(e.pointerType === "mouse")}
            onPointerLeave={() => setHovered(false)}
            // Above the map and info panel that overlap the photo while browsing
            className={`absolute z-[41] ${className}`}
        >
            <button
                onClick={() => setPinned((p) => !p)}
                aria-label="Photo license"
                aria-expanded={open}
                className="w-7 h-7 bg-black/50 hover:bg-black/70 text-white/80 hover:text-white rounded-full flex items-center justify-center backdrop-blur-sm transition-colors cursor-pointer"
            >
                <Icon size={18} />
            </button>
            {open && (
                // Padded rather than offset, so that the pointer can reach the link without leaving
                <div className="absolute bottom-full right-0 pb-1.5 w-max max-w-[min(18rem,calc(100vw-2rem))]">
                    <p className="bg-neutral-900 border border-neutral-700 text-neutral-200 text-xs px-3 py-2 rounded-lg shadow-lg break-words">
                        {photo.attribution}
                        {license && (
                            <>
                                {" "}
                                <ExternalLink
                                    href={license.url}
                                    className="inline-block align-middle hover:text-white transition-colors"
                                >
                                    <span
                                        role="img"
                                        aria-label={license.name}
                                        title={license.name}
                                        className="flex gap-0.5"
                                    >
                                        <CreativeCommonsIcon />
                                        {license.elements.map((element) => (
                                            <CreativeCommonsIcon key={element} symbol={element} />
                                        ))}
                                    </span>
                                </ExternalLink>
                            </>
                        )}
                        {photo.user_login && (
                            <>
                                {" "}
                                <ExternalLink
                                    href={userUrl(photo.user_login)}
                                    className="text-neutral-400 hover:text-white transition-colors"
                                >
                                    @{photo.user_login}
                                </ExternalLink>{" "}
                                on iNaturalist
                            </>
                        )}
                    </p>
                </div>
            )}
        </div>
    );
}
