/** Matches Tailwind's `lg` breakpoint */
export function isDesktop(): boolean {
    return window.matchMedia("(min-width: 1024px)").matches;
}
