import {userUrl} from "../api/inaturalist";
import type {Observation} from "../types";
import {ExternalLink} from "./ExternalLink";

interface Props {
    observation: Observation;
    className?: string;
}

export function ObserverLine({observation, className = ""}: Props) {
    if (!observation.user) {
        return null;
    }
    return (
        <p className={`text-neutral-500 text-xs flex items-center gap-2 ${className}`}>
            <ExternalLink href={userUrl(observation.user.login)} className="hover:text-neutral-300 transition-colors">
                @{observation.user.login}
            </ExternalLink>
            {observation.observed_on_string && <span>{observation.observed_on_string}</span>}
        </p>
    );
}
