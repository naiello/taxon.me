import "@testing-library/jest-dom/vitest";
import {cleanup} from "@testing-library/react";
import {afterEach, vi} from "vitest";

// MapLibre needs WebGL, which jsdom doesn't have. The basemap is purely visual, so leave it out.
vi.mock("../components/Basemap", () => ({Basemap: () => null}));

// jsdom doesn't implement matchMedia; behave like a mobile-sized screen
window.matchMedia = (query: string) =>
    ({
        matches: false,
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
    }) as unknown as MediaQueryList;

// jsdom doesn't implement scrolling
Element.prototype.scrollIntoView = () => {};

// Tailwind isn't loaded in tests. Supporting its `hidden` class keeps desktop-only elements out of role
// queries, matching what a phone-sized browser shows.
const style = document.createElement("style");
style.textContent = ".hidden { display: none; }";
document.head.appendChild(style);

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    localStorage.clear();
});
