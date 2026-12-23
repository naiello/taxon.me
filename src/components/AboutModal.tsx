import {ExternalLink} from "./ExternalLink";

declare const __COMMIT_HASH__: string;

const REPO_URL = "https://github.com/naiello/taxon.me";
const LINK_CLASS = "text-green-400 hover:underline";

export function AboutButton({onClick, className = ""}: {onClick: () => void; className?: string}) {
    return (
        <button
            onClick={onClick}
            className={`w-6 h-6 rounded-full border border-neutral-600 hover:border-neutral-400 text-neutral-500 hover:text-neutral-300 transition-colors cursor-pointer flex items-center justify-center text-xs font-semibold ${className}`}
            aria-label="About"
        >
            ?
        </button>
    );
}

interface Props {
    onClose: () => void;
}

export function AboutModal({onClose}: Props) {
    const timestamp = new Date().toISOString();
    const commitHash = __COMMIT_HASH__;

    return (
        <div
            className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
            onClick={onClose}
        >
            <div
                className="bg-neutral-900 border border-neutral-700 rounded-xl max-w-lg w-full max-h-full overflow-y-auto p-6 text-sm text-neutral-300 space-y-4"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between">
                    <h2 className="text-white font-semibold text-base">About</h2>
                    <button
                        onClick={onClose}
                        className="text-neutral-500 hover:text-white transition-colors cursor-pointer text-xl leading-none"
                        aria-label="Close"
                    >
                        ×
                    </button>
                </div>

                <p>
                    <a href="https://taxon.me" className={LINK_CLASS}>
                        taxon.me
                    </a>{" "}
                    is an open-source project. You can find the source code{" "}
                    <ExternalLink href={REPO_URL} className={LINK_CLASS}>
                        on GitHub
                    </ExternalLink>
                    .
                </p>

                <p>
                    This site uses data from{" "}
                    <ExternalLink href="https://inaturalist.org" className={LINK_CLASS}>
                        iNaturalist
                    </ExternalLink>
                    , but it is not affiliated with iNaturalist. If you like this project, consider{" "}
                    <ExternalLink href="https://www.inaturalist.org/pages/giving" className={LINK_CLASS}>
                        donating to iNaturalist
                    </ExternalLink>{" "}
                    to support their work.
                </p>

                <p>
                    Maps are displayed with{" "}
                    <ExternalLink href="https://leafletjs.com" className={LINK_CLASS}>
                        Leaflet
                    </ExternalLink>{" "}
                    and{" "}
                    <ExternalLink href="https://maplibre.org" className={LINK_CLASS}>
                        MapLibre
                    </ExternalLink>
                    , using tiles hosted by{" "}
                    <ExternalLink href="https://openfreemap.org" className={LINK_CLASS}>
                        OpenFreeMap
                    </ExternalLink>{" "}
                    and based on the{" "}
                    <ExternalLink href="https://www.openmaptiles.org/" className={LINK_CLASS}>
                        OpenMapTiles
                    </ExternalLink>{" "}
                    schema. Map data is ©{" "}
                    <ExternalLink href="https://www.openstreetmap.org/copyright" className={LINK_CLASS}>
                        OpenStreetMap contributors
                    </ExternalLink>
                    , with terrain shading from{" "}
                    <ExternalLink href="https://www.naturalearthdata.com" className={LINK_CLASS}>
                        Natural Earth
                    </ExternalLink>
                    .
                </p>

                <p>
                    This site does not collect or store any user data. This game runs entirely within your browser. If
                    you choose to search using your current location, the webpage will send it to iNaturalist's search
                    function in order to retrieve observations near you, but it will not store or log it. Location
                    permissions are not required to use the website and you may revoke them at any time.
                </p>

                <p>
                    If you find a bug, feel free to{" "}
                    <ExternalLink href={`${REPO_URL}/issues`} className={LINK_CLASS}>
                        open an issue on GitHub.
                    </ExternalLink>{" "}
                    Please include the following information:
                </p>
                <ul className="list-disc list-inside space-y-1 pl-2">
                    <li>
                        Commit:{" "}
                        <ExternalLink href={`${REPO_URL}/commit/${commitHash}`} className={`font-mono ${LINK_CLASS}`}>
                            {commitHash}
                        </ExternalLink>
                        .
                    </li>
                    <li>
                        Current time: <span className="font-mono">{timestamp}</span>
                    </li>
                </ul>
            </div>
        </div>
    );
}
