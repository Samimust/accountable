import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import type { SearchResult, SearchResultKind, SearchResults } from "../lib/types";

// Wait this long after the last keystroke before asking the API, so typing a
// word sends one request, not one per character.
const DEBOUNCE_MS = 200;
// Below this the query is too broad to be useful; don't search.
const MIN_QUERY_LENGTH = 2;

const GROUPS: { key: keyof SearchResults; kind: SearchResultKind; label: string }[] = [
  { key: "organizations", kind: "organization", label: "Organizations" },
  { key: "contacts", kind: "contact", label: "Contacts" },
  { key: "deals", kind: "deal", label: "Deals" },
];

const PATH_BY_KIND: Record<SearchResultKind, string> = {
  organization: "/organizations",
  contact: "/contacts",
  deal: "/deals",
};

function useDebounced(value: string, delay: number): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}

function totalCount(results: SearchResults): number {
  return results.organizations.length + results.contacts.length + results.deals.length;
}

export function SearchBox() {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const term = useDebounced(query.trim(), DEBOUNCE_MS);
  const enabled = term.length >= MIN_QUERY_LENGTH;
  const containerRef = useRef<HTMLDivElement>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["search", term],
    queryFn: () => api.search(term),
    enabled,
  });

  // Collapse the results when a click lands outside the box.
  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  function close() {
    setOpen(false);
  }

  const results = enabled ? data : undefined;
  const hasResults = results !== undefined && totalCount(results) > 0;

  return (
    <div className="searchbox" ref={containerRef}>
      <input
        className="search"
        type="search"
        placeholder="Search organizations, contacts, deals…"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "Escape") close();
        }}
        aria-label="Search"
        role="combobox"
        aria-expanded={open && enabled}
        aria-controls="searchbox-results"
      />
      {open && enabled && (
        <div className="searchbox-results" id="searchbox-results" role="listbox">
          {isLoading ? (
            <div className="searchbox-note">Searching…</div>
          ) : isError ? (
            <div className="searchbox-note">Couldn't search right now.</div>
          ) : !hasResults ? (
            <div className="searchbox-note">No matches for “{term}”.</div>
          ) : (
            GROUPS.map(({ key, label }) => {
              const items = results![key];
              if (items.length === 0) return null;
              return (
                <div className="searchbox-group" key={key}>
                  <div className="searchbox-group-label">{label}</div>
                  {items.map((item: SearchResult) => (
                    <Link
                      className="searchbox-result"
                      role="option"
                      key={`${item.kind}-${item.id}`}
                      to={`${PATH_BY_KIND[item.kind]}/${item.id}`}
                      onClick={close}
                    >
                      {item.name}
                    </Link>
                  ))}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
