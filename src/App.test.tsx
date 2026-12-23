import {cleanup, fireEvent, render, screen, within} from "@testing-library/react";
import userEvent, {type UserEvent} from "@testing-library/user-event";
import {describe, expect, it, vi} from "vitest";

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
    await user.click(screen.getByRole("button", {name: mode === "Quiz" ? "Start Quiz" : "Browse Observations"}));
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
            await user.click(await screen.findByRole("option", {name: /Crested Jays/}));
            await user.click(screen.getByRole("button", {name: "Guess"}));
        } else {
            await guess(user, "crested jays");
        }

        await user.type(input, "b");
        expect(await screen.findByRole("option", {name: /American Robin/})).toBeInTheDocument();
        expect(screen.queryByRole("option", {name: /Crested Jays/})).not.toBeInTheDocument();
        expect(screen.queryByRole("option", {name: /Blue Jay/})).not.toBeInTheDocument();
    });

    it("leaves out a correct ancestor but keeps its sub-taxa, which include the answer", async () => {
        stubApi({"taxa/autocomplete": () => ({results: [turdus, robin.taxon]})});
        const user = userEvent.setup();
        await startWorldwide(user);

        await guess(user, "Turdus");
        await user.type(screen.getByPlaceholderText("Guess the species..."), "t");

        expect(await screen.findByRole("option", {name: /American Robin/})).toBeInTheDocument();
        expect(screen.queryByRole("option", {name: /True Thrushes/})).not.toBeInTheDocument();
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
        await user.click(screen.getByRole("button", {name: "Start Quiz"}));

        const input = await screen.findByPlaceholderText("Guess the species...");
        await user.type(input, "b");
        expect(await screen.findByRole("option", {name: /American Robin/})).toBeInTheDocument();
        expect(screen.queryByRole("option", {name: /Birds/})).not.toBeInTheDocument();
        await user.clear(input);

        // A correct guess that's broader than the group doesn't widen the suggestions
        await guess(user, "Animals");
        await user.type(input, "b");
        expect(await screen.findByRole("option", {name: /American Robin/})).toBeInTheDocument();
        expect(screen.queryByRole("option", {name: /Birds/})).not.toBeInTheDocument();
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

    it("moves to the next question on enter, but only once the round has ended", async () => {
        stubApi({
            observations: () => observationsResponse([robin, {...robin, id: 201}]),
        });
        const user = userEvent.setup();
        await startWorldwide(user);

        // The enter that submits the guess shows the answer rather than going straight past it
        await guess(user, "american robin");
        expect(screen.getByText("Correct")).toBeInTheDocument();

        // Nor does holding it down
        fireEvent.keyDown(document.body, {key: "Enter", repeat: true});
        expect(screen.getByText("Correct")).toBeInTheDocument();

        await user.keyboard("{Enter}");
        expect(screen.getByPlaceholderText("Guess the species...")).toBeInTheDocument();

        await user.keyboard("{Enter}");
        expect(screen.getByPlaceholderText("Guess the species...")).toBeInTheDocument();
    });

    it.each([
        {device: "with a mouse", finePointer: true},
        {device: "on a touch screen", finePointer: false},
    ])("focuses the guess input on the next question only when it won't open a keyboard: $device", async (device) => {
        vi.stubGlobal("matchMedia", (query: string) => ({
            matches: query === "(pointer: fine)" && device.finePointer,
        }));
        stubApi({observations: () => observationsResponse([robin, blueJay])});
        const user = userEvent.setup();
        await startWorldwide(user);

        await user.click(await screen.findByRole("button", {name: "Skip"}));
        await user.click(screen.getByRole("button", {name: "Next"}));

        const input = screen.getByPlaceholderText("Guess the species...");
        if (device.finePointer) {
            expect(input).toHaveFocus();
        } else {
            expect(input).not.toHaveFocus();
        }
    });

    it("submits a picked suggestion on enter without the input being focused", async () => {
        stubApi({"taxa/autocomplete": () => ({results: [robin.taxon]})});
        const user = userEvent.setup();
        await startWorldwide(user);

        const input = await screen.findByPlaceholderText("Guess the species...");
        await user.type(input, "robin");
        await user.click(await screen.findByRole("option", {name: /American Robin/}));
        expect(input).not.toHaveFocus();

        // This shows the answer rather than going straight past it
        await user.keyboard("{Enter}");
        expect(screen.getByText("Correct")).toBeInTheDocument();
    });

    it("picks suggestions with the arrow keys, going back to the input from the top", async () => {
        stubApi({"taxa/autocomplete": () => ({results: [blueJay.taxon, robin.taxon]})});
        const user = userEvent.setup();
        await startWorldwide(user);

        const input = await screen.findByPlaceholderText("Guess the species...");
        await user.type(input, "b");
        const first = await screen.findByRole("option", {name: /Blue Jay/});
        const last = screen.getByRole("option", {name: /American Robin/});

        await user.keyboard("{ArrowDown}");
        expect(first).toHaveAttribute("aria-selected", "true");
        expect(input).toHaveAttribute("aria-activedescendant", first.id);

        await user.keyboard("{ArrowUp}");
        expect(first).toHaveAttribute("aria-selected", "false");
        expect(input).not.toHaveAttribute("aria-activedescendant");
        expect(input).toHaveFocus();

        // Going down stops at the last suggestion
        await user.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}");
        expect(last).toHaveAttribute("aria-selected", "true");

        await user.keyboard("{Enter}");
        expect(input).toHaveValue("American Robin (Turdus migratorius)");
        expect(screen.queryByRole("option")).not.toBeInTheDocument();

        await user.keyboard("{Enter}");
        expect(screen.getByText("Correct")).toBeInTheDocument();
    });

    it("fetches more observations rather than repeating a species", async () => {
        const secondRobin = {...robin, id: 201};
        stubApi({
            observations: (url) => ({
                results: url.searchParams.get("page") === "1" ? [robin, secondRobin] : [blueJay],
                total_results: 3,
            }),
        });
        const user = userEvent.setup();
        await startWorldwide(user);

        const seen = [];
        for (let i = 0; i < 3; i++) {
            await user.click(await screen.findByRole("button", {name: "Skip"}));
            seen.push(screen.getByRole("heading", {level: 3}).textContent);
            await user.click(screen.getByRole("button", {name: "Next"}));
        }

        expect(seen).toEqual(["American Robin", "Blue Jay", "American Robin"]);
    });
});

describe("looking back through a quiz", () => {
    const button = (name: string) => screen.getByRole("button", {name});
    const back = () => button("Previous question");
    const forward = () => button("Next question");
    const skipToCurrent = () => button("Skip to current question");
    const answer = () => screen.getByRole("heading", {level: 3}).textContent;

    async function skipQuestion(user: UserEvent) {
        await user.click(await screen.findByRole("button", {name: "Skip"}));
        const name = answer();
        await user.click(button("Next"));
        return name;
    }

    it("goes back to answered questions, and forward to the current one with its guesses", async () => {
        const secondRobin = {...robin, id: 201};
        stubApi({observations: () => observationsResponse([robin, blueJay, secondRobin])});
        const user = userEvent.setup();
        await startWorldwide(user);
        await screen.findByPlaceholderText("Guess the species...");
        expect(back()).toBeDisabled();
        expect(forward()).toBeDisabled();
        expect(skipToCurrent()).toBeDisabled();

        await guess(user, "first wrong guess");
        const first = await skipQuestion(user);
        const second = await skipQuestion(user);
        await guess(user, "third wrong guess");
        expect(back()).toBeEnabled();
        expect(forward()).toBeDisabled();
        expect(skipToCurrent()).toBeDisabled();

        await user.click(back());
        expect(answer()).toBe(second);
        await user.click(back());
        expect(answer()).toBe(first);
        expect(screen.getByText("Skipped")).toBeInTheDocument();
        expect(screen.getByText("first wrong guess")).toBeInTheDocument();
        expect(back()).toBeDisabled();

        await user.click(forward());
        expect(answer()).toBe(second);
        expect(screen.queryByText("first wrong guess")).not.toBeInTheDocument();
        await user.click(forward());
        expect(screen.getByPlaceholderText("Guess the species...")).toBeInTheDocument();
        expect(screen.getByText("third wrong guess")).toBeInTheDocument();
        expect(forward()).toBeDisabled();

        await user.click(back());
        await user.click(back());
        await user.click(skipToCurrent());
        expect(screen.getByText("third wrong guess")).toBeInTheDocument();
        expect(skipToCurrent()).toBeDisabled();

        // Looking back doesn't affect the score
        for (const tally of screen.getAllByTitle("Skipped")) {
            expect(tally).toHaveTextContent("2");
        }
    });

    it("can look back from the end without the finished game being saved again", async () => {
        stubApi();
        const user = userEvent.setup();
        await startWorldwide(user);
        await skipQuestion(user);
        expect(screen.getByText("No more observations")).toBeInTheDocument();

        await user.click(back());
        expect(answer()).toBe("American Robin");
        await user.click(button("←"));

        expect(screen.queryByRole("region", {name: "Resume quiz"})).not.toBeInTheDocument();
    });

    it("explains each direction the first time it can be used", async () => {
        const secondRobin = {...robin, id: 201};
        stubApi({observations: () => observationsResponse([robin, blueJay, secondRobin])});
        const user = userEvent.setup();
        const hint = () => screen.queryByRole("status", {name: "Hint"});
        await startWorldwide(user);

        await skipQuestion(user);
        expect(hint()).toHaveTextContent(/go back to previous questions/);
        await user.click(back());
        expect(hint()).toHaveTextContent(/skip back to the current one/);
        await user.click(forward());
        expect(hint()).not.toBeInTheDocument();

        // Neither comes back
        await skipQuestion(user);
        expect(hint()).not.toBeInTheDocument();
        await user.click(back());
        expect(hint()).not.toBeInTheDocument();
    });
});

describe("hints", () => {
    const GUESS_HINT = /guess the species in 5 guesses/;
    const PHOTOS_HINT = /more than one photo/;
    const PARTIAL_HINT = /partly right: the species belongs to True Thrushes/;

    const twoPhotoRobin = {...robin, photos: [...robin.photos, {...robin.photos[0], id: 1011}]};
    // Fails if there's more than one on screen
    const hint = () => screen.queryByRole("status", {name: "Hint"});
    const dismiss = (user: UserEvent) => user.click(screen.getByRole("button", {name: "Got it"}));

    it("shows one hint at a time, moving on as each is dismissed", async () => {
        stubApi({observations: () => observationsResponse([twoPhotoRobin])});
        const user = userEvent.setup();
        await startWorldwide(user);

        await screen.findByPlaceholderText("Guess the species...");
        expect(hint()).toHaveTextContent(GUESS_HINT);
        await dismiss(user);
        expect(hint()).toHaveTextContent(PHOTOS_HINT);
        await user.keyboard("{Escape}");
        expect(hint()).not.toBeInTheDocument();
        await guess(user, "Turdus");
        expect(hint()).toHaveTextContent(PARTIAL_HINT);
        await dismiss(user);
        expect(hint()).not.toBeInTheDocument();
    });

    it("doesn't repeat hints in later games, even ones that weren't dismissed", async () => {
        stubApi();
        const user = userEvent.setup();
        await startWorldwide(user);
        await screen.findByPlaceholderText("Guess the species...");
        expect(hint()).toHaveTextContent(GUESS_HINT);

        cleanup();
        await startWorldwide(user);
        await screen.findByPlaceholderText("Guess the species...");
        expect(hint()).not.toBeInTheDocument();

        await guess(user, "Turdus");
        expect(hint()).toHaveTextContent(PARTIAL_HINT);

        cleanup();
        await startWorldwide(user);
        await guess(user, "Turdus");
        expect(hint()).not.toBeInTheDocument();
    });

    it("replaces an open hint when a partial guess is made", async () => {
        stubApi({observations: () => observationsResponse([twoPhotoRobin])});
        const user = userEvent.setup();
        await startWorldwide(user);
        await screen.findByPlaceholderText("Guess the species...");
        await dismiss(user);
        expect(hint()).toHaveTextContent(PHOTOS_HINT);

        await guess(user, "Turdus");

        expect(hint()).toHaveTextContent(PARTIAL_HINT);
    });

    it("closes the photos hint once the player switches photos", async () => {
        stubApi({observations: () => observationsResponse([twoPhotoRobin])});
        const user = userEvent.setup();
        await startWorldwide(user);
        await screen.findByPlaceholderText("Guess the species...");
        await dismiss(user);

        await user.click(screen.getByRole("button", {name: "Next photo"}));

        expect(hint()).not.toBeInTheDocument();
    });

    it("explains the map's controls as they come into use", async () => {
        const user = userEvent.setup();
        const {container} = render(<App />);
        expect(hint()).not.toBeInTheDocument();
        await user.click(screen.getByRole("button", {name: "Map"}));
        expect(hint()).toHaveTextContent(/place its center/);

        await user.click(container.querySelector(".leaflet-container")!);
        expect(hint()).toHaveTextContent(/Use this slider/);
        fireEvent.change(screen.getByRole("slider", {name: "Radius"}), {target: {value: "50"}});
        expect(hint()).not.toBeInTheDocument();

        await user.click(screen.getByRole("button", {name: "Rectangle"}));
        expect(hint()).toHaveTextContent(/drag across the map/);
        await dismiss(user);
        expect(hint()).not.toBeInTheDocument();

        // None of them come back
        await user.click(screen.getByRole("button", {name: "Circle"}));
        expect(hint()).not.toBeInTheDocument();
        cleanup();
        render(<App />);
        await user.click(screen.getByRole("button", {name: "Map"}));
        expect(hint()).not.toBeInTheDocument();
    });

    it("doesn't show any while browsing", async () => {
        stubApi();
        const user = userEvent.setup();
        await startWorldwide(user, "Browse");
        await screen.findByRole("heading", {name: "American Robin"});
        expect(hint()).not.toBeInTheDocument();
    });
});

describe("photo license", () => {
    const licensedRobin = {
        ...robin,
        user: {login: "observer", name: "Olive Observer"},
        photos: [
            {
                id: 1,
                url: "https://example.com/photos/1/square.jpg",
                attribution: "(c) Olive Observer, some rights reserved (CC BY-NC)",
                license_code: "cc-by-nc",
            },
            {
                id: 2,
                url: "https://example.com/photos/2/square.jpg",
                attribution: "no rights reserved",
                license_code: "cc0",
            },
            {
                id: 3,
                url: "https://example.com/photos/3/square.jpg",
                attribution: "(c) Olive Observer, all rights reserved",
                license_code: null,
            },
        ],
    };

    const licenseButton = () => screen.findByRole("button", {name: "Photo license"});

    it.each(["Quiz", "Browse"] as const)("credits the photo on screen in %s mode when clicked", async (mode) => {
        stubApi({observations: () => observationsResponse([licensedRobin])});
        const user = userEvent.setup();
        await startWorldwide(user, mode);
        // Tapped, since a mouse would also hover
        const tapLicense = async () => user.pointer({keys: "[TouchA]", target: await licenseButton()});

        await licenseButton();
        expect(screen.queryByText(/rights reserved/)).not.toBeInTheDocument();

        await tapLicense();
        const details = screen.getByText(/^© Olive Observer, some rights reserved/);
        expect(details).toHaveTextContent(/@observer on iNaturalist$/);
        expect(within(details).getByRole("link", {name: "CC BY-NC"})).toHaveAttribute(
            "href",
            "https://creativecommons.org/licenses/by-nc/4.0/",
        );
        expect(within(details).getByRole("link", {name: "@observer"})).toHaveAttribute(
            "href",
            "https://www.inaturalist.org/people/observer",
        );
        await tapLicense();
        expect(screen.queryByText(/rights reserved/)).not.toBeInTheDocument();

        await user.click(screen.getByRole("button", {name: "Next photo"}));
        await tapLicense();
        expect(screen.getByText(/^Olive Observer, no rights reserved/)).toBeInTheDocument();
        expect(screen.getByRole("link", {name: "CC0"})).toHaveAttribute(
            "href",
            "https://creativecommons.org/publicdomain/zero/1.0/",
        );

        // Clicking elsewhere closes the details
        await user.click(screen.getByRole("button", {name: "Previous photo"}));
        expect(screen.queryByText(/rights reserved/)).not.toBeInTheDocument();
    });

    it("leaves out photos with all rights reserved, and observations with no others", async () => {
        const unlicensedJay = {...blueJay, photos: [{...blueJay.photos[0], license_code: null}]};
        const api = stubApi({observations: () => observationsResponse([unlicensedJay, licensedRobin])});
        const user = userEvent.setup();
        await startWorldwide(user, "Browse");

        expect(await screen.findByRole("heading", {name: "American Robin"})).toBeInTheDocument();
        expect(screen.queryByRole("heading", {name: "Blue Jay"})).not.toBeInTheDocument();
        expect(api.lastObservationsQuery()?.get("photo_licensed")).toBe("true");

        // The third photo isn't licensed
        await user.click(screen.getByRole("button", {name: "Next photo"}));
        expect(screen.queryByRole("button", {name: "Next photo"})).not.toBeInTheDocument();
    });

    it("shows the details while hovering", async () => {
        stubApi({observations: () => observationsResponse([licensedRobin])});
        const user = userEvent.setup();
        await startWorldwide(user);

        await user.hover(await licenseButton());
        const link = screen.getByRole("link", {name: /CC BY-NC/});
        // Moving onto the link. Sent directly as user-event leaves out relatedTarget, which browsers set.
        fireEvent.pointerOut(await licenseButton(), {relatedTarget: link, pointerType: "mouse"});
        expect(link).toBeInTheDocument();

        await user.unhover(await licenseButton());
        expect(screen.queryByText(/rights reserved/)).not.toBeInTheDocument();
    });
});

describe("browse", () => {
    it.each(["Quiz", "Browse"] as const)("can't switch modes after starting in %s mode", async (mode) => {
        stubApi();
        const user = userEvent.setup();
        await startWorldwide(user, mode);
        await screen.findByRole("button", {name: "←"});

        expect(screen.queryByRole("button", {name: "Quiz"})).not.toBeInTheDocument();
        expect(screen.queryByRole("button", {name: "Browse"})).not.toBeInTheDocument();
    });

    it("shows identified, living organisms and leaves out the rest", async () => {
        stubApi({observations: () => observationsResponse([robin, blueJay, deadRobin, unidentified])});
        const user = userEvent.setup();
        await startWorldwide(user, "Browse");

        expect(await screen.findByRole("heading", {name: "American Robin"})).toBeInTheDocument();
        expect(screen.getByRole("heading", {name: "Blue Jay"})).toBeInTheDocument();
        expect(screen.queryByText("Dead Robin")).not.toBeInTheDocument();
    });

    it("links to the observation, by scientific name if there's no common name", async () => {
        const unnamedJay = {...blueJay, taxon: {...blueJay.taxon, preferred_common_name: undefined}};
        stubApi({observations: () => observationsResponse([robin, unnamedJay])});
        const user = userEvent.setup();
        await startWorldwide(user, "Browse");

        const heading = await screen.findByRole("heading", {name: "American Robin"});
        expect(within(heading).getByRole("link")).toHaveAttribute(
            "href",
            "https://www.inaturalist.org/observations/101",
        );
        const unnamedHeading = screen.getByRole("heading", {name: "Cyanocitta cristata"});
        expect(within(unnamedHeading).getByRole("link")).toHaveAttribute(
            "href",
            "https://www.inaturalist.org/observations/102",
        );
    });
});

describe("search", () => {
    it("describes the chosen mode and labels the start button to match", async () => {
        stubApi();
        const user = userEvent.setup();
        render(<App />);
        expect(screen.getByText("Practice species identification")).toBeInTheDocument();
        expect(screen.getByRole("button", {name: "Start Quiz"})).toBeInTheDocument();

        await user.click(screen.getByRole("button", {name: "Browse"}));

        expect(screen.getByText("Browse observations freely")).toBeInTheDocument();
        expect(screen.getByRole("button", {name: "Browse Observations"})).toBeInTheDocument();
        expect(screen.queryByRole("button", {name: "Start Quiz"})).not.toBeInTheDocument();
    });

    it("searches observations within a chosen place", async () => {
        const api = stubApi();
        const user = userEvent.setup();
        render(<App />);

        await user.type(screen.getByPlaceholderText("Search for a place..."), "Yosemite");
        await user.click(await screen.findByRole("button", {name: /Yosemite National Park/}));
        await user.click(screen.getByRole("button", {name: "Start Quiz"}));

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
        await user.click(screen.getByRole("button", {name: "Start Quiz"}));

        await screen.findByPlaceholderText("Guess the species...");
        const query = api.lastObservationsQuery();
        expect(query?.get("taxon_id")).toBe("3");
        expect(query?.get("user_id")).toBe("477");
        expect(screen.getByTitle("Birds · @kueda")).toHaveTextContent("Birds · @kueda");
        expect(screen.getByRole("link", {name: "@kueda"})).toHaveAttribute(
            "href",
            "https://www.inaturalist.org/people/kueda",
        );
    });

    it("only describes the filters that were chosen", async () => {
        stubApi();
        const user = userEvent.setup();
        await startWorldwide(user);

        await screen.findByPlaceholderText("Guess the species...");
        expect(screen.getByText("Worldwide")).toBeInTheDocument();
        expect(screen.queryByText(/All groups/)).not.toBeInTheDocument();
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

describe("resuming a game", () => {
    const banner = () => screen.queryByRole("region", {name: "Resume quiz"});
    const goBack = (user: UserEvent) => user.click(screen.getByRole("button", {name: "←"}));

    /** Skips the current observation, returning its name */
    async function skip(user: UserEvent) {
        await user.click(await screen.findByRole("button", {name: "Skip"}));
        return screen.getByRole("heading", {level: 3}).textContent;
    }

    it("describes the game that was left, even after a reload", async () => {
        stubApi();
        const user = userEvent.setup();
        const {unmount} = render(<App />);
        expect(banner()).not.toBeInTheDocument();
        await user.type(screen.getByPlaceholderText("Search for a place..."), "Yosemite");
        await user.click(await screen.findByRole("button", {name: /Yosemite National Park/}));
        await user.click(screen.getByRole("button", {name: "Birds"}));
        await user.type(screen.getByPlaceholderText("Search iNaturalist users..."), "kueda");
        await user.click(await screen.findByRole("button", {name: /@kueda/}));
        await user.click(screen.getByRole("button", {name: "Start Quiz"}));
        await guess(user, "american robin");

        unmount();
        render(<App />);

        expect(banner()).toHaveTextContent("Yosemite National Park (25 km) · Birds · @kueda");
        expect(banner()).toHaveTextContent("just now");
        expect(within(banner()!).getByTitle("Correct")).toHaveTextContent("1");
    });

    it("restores the search and score, and leaves out observations already shown", async () => {
        const api = stubApi({observations: () => observationsResponse([robin, blueJay])});
        const user = userEvent.setup();
        render(<App />);
        await user.click(screen.getByRole("button", {name: "Worldwide"}));
        await user.click(screen.getByRole("button", {name: "Birds"}));
        await user.click(screen.getByRole("button", {name: "Start Quiz"}));
        const first = await skip(user);
        await goBack(user);

        await user.click(screen.getByRole("button", {name: "Resume"}));
        const second = await skip(user);

        expect([first, second].sort()).toEqual(["American Robin", "Blue Jay"]);
        expect(api.lastObservationsQuery()?.get("taxon_id")).toBe("3");
        for (const tally of screen.getAllByTitle("Skipped")) {
            expect(tally).toHaveTextContent("2");
        }

        // With nothing left to show, there's no game to go back to
        await user.click(screen.getByRole("button", {name: "Next"}));
        expect(screen.getByText("No more observations")).toBeInTheDocument();
        await goBack(user);
        expect(banner()).not.toBeInTheDocument();
    });

    it("returns to the unfinished question with its guesses, even after a reload", async () => {
        stubApi();
        const user = userEvent.setup();
        await startWorldwide(user);
        await guess(user, "Turdus");
        await guess(user, "nope");

        // Newer observations shouldn't take the question's place, nor should it come up twice
        stubApi({observations: () => observationsResponse([blueJay, robin])});
        // Resuming more than once shouldn't make a difference
        for (let i = 0; i < 2; i++) {
            cleanup();
            render(<App />);
            await user.click(screen.getByRole("button", {name: "Resume"}));
            expect(await screen.findByText("nope")).toBeInTheDocument();
            expect(screen.getByRole("link", {name: "True Thrushes"})).toBeInTheDocument();
        }

        for (let i = 0; i < 3; i++) {
            await guess(user, "nope");
        }
        expect(screen.getByRole("heading", {name: "American Robin"})).toBeInTheDocument();
        expect(screen.getByText("Partial")).toBeInTheDocument();

        await user.click(screen.getByRole("button", {name: "Next"}));
        expect(await skip(user)).toBe("Blue Jay");
        await user.click(screen.getByRole("button", {name: "Next"}));
        expect(screen.getByText("No more observations")).toBeInTheDocument();
    });

    it("keeps loading when every observation on a page was already shown", async () => {
        stubApi({
            observations: (url) => ({
                results: url.searchParams.get("page") === "1" ? [robin] : [blueJay],
                total_results: 2,
            }),
        });
        const user = userEvent.setup();
        await startWorldwide(user);
        expect(await skip(user)).toBe("American Robin");
        await goBack(user);

        await user.click(screen.getByRole("button", {name: "Resume"}));

        expect(await skip(user)).toBe("Blue Jay");
    });

    it("doesn't start with the species shown last", async () => {
        const secondRobin = {...robin, id: 201};
        stubApi({observations: () => observationsResponse([robin])});
        const user = userEvent.setup();
        await startWorldwide(user);
        await skip(user);
        await goBack(user);

        stubApi({observations: () => observationsResponse([robin, secondRobin, blueJay])});
        await user.click(screen.getByRole("button", {name: "Resume"}));

        expect(await skip(user)).toBe("Blue Jay");
    });

    it("forgets the game when dismissed", async () => {
        stubApi();
        const user = userEvent.setup();
        await startWorldwide(user);
        await skip(user);
        await goBack(user);

        await user.click(screen.getByRole("button", {name: "Discard saved quiz"}));
        expect(banner()).not.toBeInTheDocument();

        cleanup();
        render(<App />);
        expect(banner()).not.toBeInTheDocument();
    });

    it("keeps an earlier game's progress until a new game has a result", async () => {
        stubApi();
        const user = userEvent.setup();
        await startWorldwide(user);
        await skip(user);
        await goBack(user);

        await user.click(screen.getByRole("button", {name: "Worldwide"}));
        await user.click(screen.getByRole("button", {name: "Birds"}));
        await user.click(screen.getByRole("button", {name: "Start Quiz"}));
        await screen.findByPlaceholderText("Guess the species...");
        await goBack(user);
        expect(banner()).toHaveTextContent("Worldwide · All groups");

        await user.click(screen.getByRole("button", {name: "Worldwide"}));
        await user.click(screen.getByRole("button", {name: "Birds"}));
        await user.click(screen.getByRole("button", {name: "Start Quiz"}));
        await skip(user);
        await goBack(user);
        expect(banner()).toHaveTextContent("Worldwide · Birds");
    });

    it("keeps the game when resuming fails to load", async () => {
        stubApi();
        const user = userEvent.setup();
        await startWorldwide(user);
        await skip(user);
        await goBack(user);

        stubApi({observations: () => new Response("Server error", {status: 500})});
        await user.click(screen.getByRole("button", {name: "Resume"}));
        expect(await screen.findByText(/failed/i)).toBeInTheDocument();
        await goBack(user);

        expect(banner()).toBeInTheDocument();
    });

    it("isn't offered after only browsing", async () => {
        stubApi();
        const user = userEvent.setup();
        await startWorldwide(user, "Browse");
        await screen.findByRole("heading", {name: "American Robin"});
        await goBack(user);

        expect(banner()).not.toBeInTheDocument();
    });
});
