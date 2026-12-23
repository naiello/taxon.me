import {observationUrl} from "../api/inaturalist";
import type {Observation} from "../types";
import {ExternalLink} from "./ExternalLink";
import {ObservationMap} from "./ObservationMap";
import {ObserverLine} from "./ObserverLine";
import {PhotoCarousel} from "./PhotoCarousel";
import {TaxonLineage} from "./TaxonLineage";
import {PinIcon} from "./icons";

/** Height of the feed header, so each card fills the rest of the viewport */
const HEADER_HEIGHT_PX = 44;

interface Props {
    observation: Observation;
    showMap: boolean;
    onShowMapChange: (show: boolean) => void;
}

export function BrowseCard({observation, showMap, onShowMapChange}: Props) {
    const {taxon} = observation;

    return (
        <div
            className="flex flex-col relative w-full overflow-hidden lg:block"
            style={{height: `calc(100dvh - ${HEADER_HEIGHT_PX}px)`, scrollSnapAlign: "start"}}
        >
            <div className="flex-1 min-h-0 relative lg:absolute lg:inset-0">
                {/* On desktop, the license goes in the gap below the map */}
                <PhotoCarousel photos={observation.photos} licenseClassName="bottom-3 right-3 lg:bottom-7" />
            </div>

            {/* Map overlay — desktop only */}
            {observation.location && (
                <div className="hidden lg:block absolute bottom-16 right-3 z-[40]">
                    <ToggleableMap
                        observation={observation}
                        show={showMap}
                        onShowChange={onShowMapChange}
                        mapClassName="h-40 w-48 group-hover/map:h-72 group-hover/map:w-80 transition-all duration-200 rounded-lg border border-neutral-700 shadow-lg"
                    />
                </div>
            )}

            {/* Info panel — below photo on mobile, overlay on desktop */}
            <div
                className="shrink-0 overflow-y-auto bg-neutral-900 px-4 py-3 pb-6 lg:pr-14 lg:pb-8 lg:overflow-y-visible lg:absolute lg:bottom-0 lg:left-0 lg:right-0 lg:bg-transparent lg:bg-gradient-to-t lg:from-black/80 lg:via-black/40 lg:to-transparent lg:pt-16"
                style={{maxHeight: "40dvh"}}
            >
                <div className="flex gap-3 items-end">
                    <div className="flex-1 min-w-0">
                        {taxon.preferred_common_name && (
                            <h2 className="text-xl font-bold text-white">
                                <ExternalLink
                                    href={observationUrl(observation.id)}
                                    className="hover:text-neutral-200 transition-colors"
                                >
                                    {taxon.preferred_common_name}
                                </ExternalLink>
                            </h2>
                        )}
                        <p className="text-neutral-300 italic text-sm">{taxon.name}</p>
                        {taxon.ancestors && (
                            <TaxonLineage ancestors={taxon.ancestors} className="text-neutral-400 mt-0.5" />
                        )}
                        {observation.place_guess && (
                            <p className="text-neutral-400 text-xs mt-1">{observation.place_guess}</p>
                        )}
                        <ObserverLine observation={observation} className="mt-1" />
                    </div>
                    {/* Map — inline on mobile */}
                    {observation.location && (
                        <ToggleableMap
                            observation={observation}
                            show={showMap}
                            onShowChange={onShowMapChange}
                            mapClassName="h-32 w-40 rounded-lg border border-neutral-700 shadow-lg"
                            className="shrink-0 lg:hidden"
                        />
                    )}
                </div>
            </div>
        </div>
    );
}

interface ToggleableMapProps {
    observation: Observation;
    show: boolean;
    onShowChange: (show: boolean) => void;
    mapClassName: string;
    className?: string;
}

/** A small map with a close button, collapsing to a pin button when hidden */
function ToggleableMap({observation, show, onShowChange, mapClassName, className = ""}: ToggleableMapProps) {
    if (!show) {
        return (
            <button
                onClick={() => onShowChange(true)}
                className={`w-8 h-8 bg-black/60 hover:bg-black/80 text-white rounded-full flex items-center justify-center cursor-pointer ${className}`}
                aria-label="Show map"
            >
                <PinIcon />
            </button>
        );
    }
    return (
        <div className={`relative group/map ${className}`}>
            <ObservationMap observation={observation} className={mapClassName} />
            <button
                onClick={() => onShowChange(false)}
                className="absolute top-1 right-1 z-[1000] w-6 h-6 bg-black/60 hover:bg-black/80 text-white rounded-full flex items-center justify-center text-xs cursor-pointer"
                aria-label="Close map"
            >
                ×
            </button>
        </div>
    );
}
