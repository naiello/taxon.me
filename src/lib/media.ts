/** Matches Tailwind's `lg` breakpoint */
export function isDesktop(): boolean {
    return window.matchMedia("(min-width: 1024px)").matches;
}

/** Whether the main input is a mouse or trackpad, so focusing a text box won't bring up an on-screen keyboard */
export function hasFinePointer(): boolean {
    return window.matchMedia("(pointer: fine)").matches;
}
