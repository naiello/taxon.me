import {useState} from "react";

import {LocationPicker} from "./components/LocationPicker";
import {ObservationFeed} from "./components/ObservationFeed";
import type {AppMode, SavedGame, SearchParams} from "./types";

interface Session {
    searchParams: SearchParams;
    initialMode: AppMode;
    /** The game being continued, if this isn't a new one */
    resumedGame?: SavedGame;
}

function App() {
    const [session, setSession] = useState<Session | null>(null);

    if (session) {
        return <ObservationFeed {...session} onBack={() => setSession(null)} />;
    }

    return (
        <LocationPicker
            onSelect={(searchParams, initialMode) => setSession({searchParams, initialMode})}
            onResume={(game) => setSession({searchParams: game.searchParams, initialMode: "quiz", resumedGame: game})}
        />
    );
}

export default App;
