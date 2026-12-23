const UNITS = [
    {unit: "day", ms: 24 * 60 * 60 * 1000},
    {unit: "hour", ms: 60 * 60 * 1000},
    {unit: "minute", ms: 60 * 1000},
] as const;

const formatter = new Intl.RelativeTimeFormat("en", {numeric: "always"});

/** Describes how long ago a timestamp was, e.g. "25 minutes ago" */
export function formatTimeAgo(timestamp: number): string {
    const elapsed = Date.now() - timestamp;
    const largest = UNITS.find(({ms}) => elapsed >= ms);
    return largest ? formatter.format(-Math.floor(elapsed / largest.ms), largest.unit) : "just now";
}
