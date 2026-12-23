import {render, screen} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {describe, expect, it} from "vitest";

import App from "../App";
import {aves, stubApi} from "../test/fakeApi";

const total = (count: number) => () => ({results: [], total_results: count});
const failure = () => new Response("Error", {status: 500});

describe("search counts", () => {
    it("shows roughly how much matches, without loading any observations", async () => {
        const api = stubApi({observations: total(12437), "observations/species_counts": total(310)});
        const user = userEvent.setup();
        render(<App />);
        expect(screen.queryByText(/Counting/)).not.toBeInTheDocument();

        await user.click(screen.getByRole("button", {name: "Worldwide"}));

        expect(screen.getByText("Counting observations…")).toBeInTheDocument();
        expect(await screen.findByText("About 12,400 observations of 310 species")).toBeInTheDocument();
        expect(api.lastObservationsQuery()?.get("per_page")).toBe("0");
    });

    it("updates when the filters change", async () => {
        stubApi({
            observations: (url) => total(url.searchParams.get("taxon_id") === String(aves.id) ? 1 : 50)(),
        });
        const user = userEvent.setup();
        render(<App />);
        await user.click(screen.getByRole("button", {name: "Worldwide"}));
        expect(await screen.findByText("About 50 observations of 1 species")).toBeInTheDocument();

        await user.click(screen.getByRole("button", {name: "Birds"}));

        expect(screen.queryByText(/About 50/)).not.toBeInTheDocument();
        expect(await screen.findByText("About 1 observation of 1 species")).toBeInTheDocument();
    });

    it("says when nothing matches", async () => {
        stubApi({observations: total(0), "observations/species_counts": total(0)});
        const user = userEvent.setup();
        render(<App />);
        await user.click(screen.getByRole("button", {name: "Worldwide"}));

        expect(await screen.findByText("No observations found")).toBeInTheDocument();
    });

    it("leaves out the species if they can't be counted", async () => {
        stubApi({observations: total(50), "observations/species_counts": failure});
        const user = userEvent.setup();
        render(<App />);
        await user.click(screen.getByRole("button", {name: "Worldwide"}));

        expect(await screen.findByText("About 50 observations")).toBeInTheDocument();
    });

    it("can still start a search if counting fails", async () => {
        stubApi({observations: failure});
        const user = userEvent.setup();
        render(<App />);
        await user.click(screen.getByRole("button", {name: "Worldwide"}));
        await screen.findByText("Counting observations…");

        await expect.poll(() => screen.queryByText("Counting observations…")).toBeNull();
        expect(screen.getByRole("button", {name: "Start Quiz"})).toBeEnabled();
    });
});
