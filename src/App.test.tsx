import {render, screen} from "@testing-library/react";
import userEvent, {type UserEvent} from "@testing-library/user-event";
import {describe, expect, it} from "vitest";

import App from "./App";
import {
    aves,
    blueJay,
    cyanocitta,
    deadRobin,
    observationsResponse,
    robin,
    stubApi,
    turdus,
    unidentified,
} from "./test/fakeApi";

async function startWorldwide(user: UserEvent, mode: "Quiz" | "Browse" = "Quiz") {
    render(<App />);
    await user.click(screen.getByRole("button", {name: "Worldwide"}));
    await user.click(screen.getByRole("button", {name: mode}));
    await user.click(screen.getByRole("button", {name: "Browse Observations"}));
}

async function guess(user: UserEvent, text: string) {
    await user.type(await screen.findByPlaceholderText("Guess the species..."), `${text}{Enter}`);
}

describe("quiz", () => {
    it("ends the round when the species is guessed and counts it in the score", async () => {
        stubApi();
        const user = userEvent.setup();
        await startWorldwide(user);

        await guess(user, "american robin");

        expect(screen.getByText("Correct")).toBeInTheDocument();
        expect(screen.getByRole("heading", {name: "American Robin"})).toBeInTheDocument();
        for (const tally of screen.getAllByTitle("Correct")) {
            expect(tally).toHaveTextContent("1");
        }
    });

    it("gives partial credit for guessing an ancestor, then ends as partial when guesses run out", async () => {
        stubApi();
        const user = userEvent.setup();
        await startWorldwide(user);

        await guess(user, "Turdus");

        // The round continues, showing the lineage down to the guessed genus
        expect(screen.getByPlaceholderText("Guess the species...")).toBeInTheDocument();
        expect(screen.getByRole("link", {name: "True Thrushes"})).toBeInTheDocument();

        for (let i = 0; i < 4; i++) {
            await guess(user, "nope");
        }

        expect(screen.getByText("Partial")).toBeInTheDocument();
        expect(screen.queryByPlaceholderText("Guess the species...")).not.toBeInTheDocument();
    });

    it("reveals the answer as incorrect after five wrong guesses", async () => {
        stubApi();
        const user = userEvent.setup();
        await startWorldwide(user);

        for (let i = 0; i < 5; i++) {
            await guess(user, "nope");
        }

        expect(screen.getByText("Incorrect")).toBeInTheDocument();
        expect(screen.getByRole("heading", {name: "American Robin"})).toBeInTheDocument();
    });

    it.each([
        {how: "picked from the suggestions", pick: true},
        {how: "typed in full", pick: false},
    ])("leaves out a wrong guess $how, and its sub-taxa, from later suggestions", async ({pick}) => {
        stubApi({"taxa/autocomplete": () => ({results: [robin.taxon, cyanocitta, blueJay.taxon]})});
        const user = userEvent.setup();
        await startWorldwide(user);

        const input = await screen.findByPlaceholderText("Guess the species...");
        if (pick) {
            await user.type(input, "crested");
            await user.click(await screen.findByRole("button", {name: /Crested Jays/}));
            await user.click(screen.getByRole("button", {name: "Guess"}));
        } else {
            await guess(user, "crested jays");
        }

        await user.type(input, "b");
        expect(await screen.findByRole("button", {name: /American Robin/})).toBeInTheDocument();
        expect(screen.queryByRole("button", {name: /Crested Jays/})).not.toBeInTheDocument();
        expect(screen.queryByRole("button", {name: /Blue Jay/})).not.toBeInTheDocument();
    });

    it("leaves out a correct ancestor but keeps its sub-taxa, which include the answer", async () => {
        stubApi({"taxa/autocomplete": () => ({results: [turdus, robin.taxon]})});
        const user = userEvent.setup();
        await startWorldwide(user);

        await guess(user, "Turdus");
        await user.type(screen.getByPlaceholderText("Guess the species..."), "t");

        expect(await screen.findByRole("button", {name: /American Robin/})).toBeInTheDocument();
        expect(screen.queryByRole("button", {name: /True Thrushes/})).not.toBeInTheDocument();
    });

    it("only suggests taxa within the group being filtered by, leaving out the group itself", async () => {
        const searchedWithin: (string | null)[] = [];
        stubApi({
            "taxa/autocomplete": (url) => {
                searchedWithin.push(url.searchParams.get("taxon_id"));
                return {results: [aves, robin.taxon]};
            },
        });
        const user = userEvent.setup();
        render(<App />);
        await user.click(screen.getByRole("button", {name: "Worldwide"}));
        await user.click(screen.getByRole("button", {name: "Birds"}));
        await user.click(screen.getByRole("button", {name: "Browse Observations"}));

        const input = await screen.findByPlaceholderText("Guess the species...");
        await user.type(input, "b");
        expect(await screen.findByRole("button", {name: /American Robin/})).toBeInTheDocument();
        expect(screen.queryByRole("button", {name: /Birds/})).not.toBeInTheDocument();
        await user.clear(input);

        // A correct guess that's broader than the group doesn't widen the suggestions
        await guess(user, "Animals");
        await user.type(input, "b");
        expect(await screen.findByRole("button", {name: /American Robin/})).toBeInTheDocument();
        expect(screen.queryByRole("button", {name: /Birds/})).not.toBeInTheDocument();
        expect(new Set(searchedWithin)).toEqual(new Set([String(aves.id)]));
    });

    it("moves through each observation until there are none left", async () => {
        stubApi({observations: () => observationsResponse([robin, blueJay])});
        const user = userEvent.setup();
        await startWorldwide(user);

        // Observations are shuffled, so only check that each one comes up once
        const seen = [];
        for (let i = 0; i < 2; i++) {
            await user.click(await screen.findByRole("button", {name: "Skip"}));
            expect(screen.getByText("Skipped")).toBeInTheDocument();
            seen.push(screen.getByRole("heading", {level: 3}).textContent);
            await user.click(screen.getByRole("button", {name: "Next"}));
        }

        expect(seen.sort()).toEqual(["American Robin", "Blue Jay"]);
        expect(screen.getByText("No more observations")).toBeInTheDocument();
    });
});

describe("browse", () => {
    it("shows identified, living organisms and leaves out the rest", async () => {
        stubApi({observations: () => observationsResponse([robin, blueJay, deadRobin, unidentified])});
        const user = userEvent.setup();
        await startWorldwide(user, "Browse");

        expect(await screen.findByRole("heading", {name: "American Robin"})).toBeInTheDocument();
        expect(screen.getByRole("heading", {name: "Blue Jay"})).toBeInTheDocument();
        expect(screen.queryByText("Dead Robin")).not.toBeInTheDocument();
    });
});

describe("search", () => {
    it("searches observations within a chosen place", async () => {
        const api = stubApi();
        const user = userEvent.setup();
        render(<App />);

        await user.type(screen.getByPlaceholderText("Search for a place..."), "Yosemite");
        await user.click(await screen.findByRole("button", {name: /Yosemite National Park/}));
        await user.click(screen.getByRole("button", {name: "Browse Observations"}));

        await screen.findByPlaceholderText("Guess the species...");
        // Yosemite has no boundary in the fake API, so it's searched as a circle around its location
        const query = api.lastObservationsQuery();
        expect(query?.get("lat")).toBe("37.84");
        expect(query?.get("lng")).toBe("-119.51");
    });

    it("applies the group and observer filters", async () => {
        const api = stubApi();
        const user = userEvent.setup();
        render(<App />);

        await user.click(screen.getByRole("button", {name: "Worldwide"}));
        await user.click(screen.getByRole("button", {name: "Birds"}));
        await user.type(screen.getByPlaceholderText("Search iNaturalist users..."), "kueda");
        await user.click(await screen.findByRole("button", {name: /@kueda/}));
        await user.click(screen.getByRole("button", {name: "Browse Observations"}));

        await screen.findByPlaceholderText("Guess the species...");
        const query = api.lastObservationsQuery();
        expect(query?.get("taxon_id")).toBe("3");
        expect(query?.get("user_id")).toBe("477");
    });

    it("shows an error when observations can't be loaded", async () => {
        stubApi({observations: () => new Response("Server error", {status: 500})});
        const user = userEvent.setup();
        await startWorldwide(user);

        expect(await screen.findByText(/failed/i)).toBeInTheDocument();
    });

    it("returns to the location picker from the feed", async () => {
        stubApi();
        const user = userEvent.setup();
        await startWorldwide(user);

        await user.click(await screen.findByRole("button", {name: "←"}));

        expect(screen.getByPlaceholderText("Search for a place...")).toBeInTheDocument();
    });
});
