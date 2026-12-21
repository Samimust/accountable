import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import type { SearchResults } from "../lib/types";

const search = vi.fn();
vi.mock("../lib/api", () => ({
  api: { search: (q: string) => search(q) },
}));

import { SearchBox } from "./SearchBox";

const results: SearchResults = {
  organizations: [{ id: 1, kind: "organization", name: "Globex Corp" }],
  contacts: [{ id: 2, kind: "contact", name: "Gloria Vance" }],
  deals: [{ id: 3, kind: "deal", name: "Globex renewal" }],
};

function renderBox() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <SearchBox />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  search.mockReset();
});

describe("SearchBox", () => {
  it("queries the API and renders results grouped by kind", async () => {
    search.mockResolvedValue(results);
    renderBox();

    await userEvent.type(screen.getByRole("combobox"), "glo");

    await waitFor(() => expect(search).toHaveBeenCalledWith("glo"));
    expect(await screen.findByText("Organizations")).toBeInTheDocument();
    expect(screen.getByText("Contacts")).toBeInTheDocument();
    expect(screen.getByText("Deals")).toBeInTheDocument();
    expect(screen.getByText("Globex Corp")).toBeInTheDocument();
    expect(screen.getByText("Gloria Vance")).toBeInTheDocument();
    expect(screen.getByText("Globex renewal")).toBeInTheDocument();
  });

  it("links each result to its detail page", async () => {
    search.mockResolvedValue(results);
    renderBox();

    await userEvent.type(screen.getByRole("combobox"), "glo");

    expect((await screen.findByText("Globex Corp")).closest("a")).toHaveAttribute(
      "href",
      "/organizations/1",
    );
    expect(screen.getByText("Gloria Vance").closest("a")).toHaveAttribute("href", "/contacts/2");
    expect(screen.getByText("Globex renewal").closest("a")).toHaveAttribute("href", "/deals/3");
  });

  it("does not search for a query shorter than two characters", async () => {
    search.mockResolvedValue(results);
    renderBox();

    await userEvent.type(screen.getByRole("combobox"), "g");

    // Let the debounce fire (wrapped in act so its state update is flushed),
    // then confirm the API was never called for a one-character query.
    await act(() => new Promise((r) => setTimeout(r, 300)));
    expect(search).not.toHaveBeenCalled();
  });

  it("shows an empty-state note when nothing matches", async () => {
    search.mockResolvedValue({ organizations: [], contacts: [], deals: [] });
    renderBox();

    await userEvent.type(screen.getByRole("combobox"), "zzz");

    expect(await screen.findByText(/No matches/)).toBeInTheDocument();
  });

  it("collapses the results on Escape", async () => {
    search.mockResolvedValue(results);
    renderBox();

    const input = screen.getByRole("combobox");
    await userEvent.type(input, "glo");
    expect(await screen.findByText("Globex Corp")).toBeInTheDocument();

    await userEvent.type(input, "{Escape}");
    await waitFor(() => expect(screen.queryByText("Globex Corp")).not.toBeInTheDocument());
  });
});
