"use client";

import type { CityOption } from "@/lib/cities";
import { useEffect, useId, useState } from "react";

type Choice = "keep" | "clear" | "set" | "edit";

export function CityPicker({ initialLabel, initialPlaceId }: { initialLabel: string; initialPlaceId: string | null }) {
  const listId = useId();
  const [text, setText] = useState(initialLabel);
  const [choice, setChoice] = useState<Choice>(initialLabel ? "keep" : "clear");
  const [picked, setPicked] = useState<CityOption | null>(null);
  const [results, setResults] = useState<CityOption[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (picked && text === picked.label) return;
    const query = text.trim();
    if (query.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setStatus("Searching…");
      void fetch(`/api/cities?q=${encodeURIComponent(query)}`, { signal: controller.signal })
        .then(async (response) => {
          const body = (await response.json()) as { results?: CityOption[]; error?: string };
          if (!response.ok || body.error) {
            setResults([]);
            setOpen(true);
            setStatus("City search is unavailable. Try again.");
            return;
          }
          const next = body.results ?? [];
          setResults(next);
          setActive(0);
          setOpen(true);
          setStatus(next.length === 0 ? "No cities match that." : `${next.length} matching ${next.length === 1 ? "city" : "cities"}.`);
        })
        .catch((error: unknown) => {
          if (error instanceof DOMException && error.name === "AbortError") return;
          setResults([]);
          setOpen(true);
          setStatus("City search is unavailable. Try again.");
        });
    }, 300);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [text, picked]);

  useEffect(() => {
    if (!open) return;
    document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, open, listId]);

  function choose(city: CityOption) {
    setPicked(city);
    setText(city.label);
    setChoice("set");
    setOpen(false);
    setStatus(city.label);
  }

  function clearCity() {
    setPicked(null);
    setText("");
    setChoice("clear");
    setResults([]);
    setOpen(false);
    setStatus("City cleared.");
  }

  function onText(value: string) {
    setText(value);
    setPicked(null);
    if (value.trim().length < 2) {
      setResults([]);
      setOpen(false);
      setStatus("");
    }
    if (!value.trim()) setChoice("clear");
    else if (value === initialLabel) setChoice("keep");
    else setChoice("edit");
  }

  const activeId = open && results[active] ? `${listId}-${active}` : undefined;

  return (
    <div className="grid gap-1.5 text-sm">
      <span id={`${listId}-label`} className="font-medium">
        City
      </span>
      <div className="relative">
        <input
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open && results.length > 0}
          aria-controls={open && results.length > 0 ? listId : undefined}
          aria-activedescendant={activeId}
          aria-labelledby={`${listId}-label`}
          value={text}
          placeholder="Search for a city"
          autoComplete="off"
          autoCapitalize="words"
          spellCheck={false}
          enterKeyHint="search"
          className="h-10 w-full rounded-lg border border-input bg-card px-3 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm"
          onChange={(event) => onText(event.target.value)}
          onFocus={() => {
            if (results.length > 0 && text.trim().length >= 2 && text !== picked?.label) setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              if (results.length === 0) return;
              setOpen(true);
              setActive((index) => Math.min(index + 1, results.length - 1));
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              if (results.length === 0) return;
              setOpen(true);
              setActive((index) => Math.max(index - 1, 0));
            } else if (event.key === "Enter" && open && results[active]) {
              event.preventDefault();
              choose(results[active]);
            } else if (event.key === "Escape" && open) {
              event.preventDefault();
              setOpen(false);
            }
          }}
        />
        {open && results.length > 0 ? (
          <ul
            id={listId}
            role="listbox"
            aria-labelledby={`${listId}-label`}
            className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-2xl border border-border bg-card py-1 shadow-md"
          >
            {results.map((city, index) => (
              <li
                key={city.id}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                className={`cursor-pointer px-3 py-2.5 text-sm ${index === active ? "bg-paper-deep" : ""}`}
                onPointerDown={(event) => {
                  event.preventDefault();
                  choose(city);
                }}
              >
                {city.label}
              </li>
            ))}
          </ul>
        ) : null}
        {open && results.length === 0 && status ? (
          <p className="absolute z-20 mt-1 w-full rounded-2xl border border-border bg-card px-3 py-2 text-sm text-muted-foreground shadow-md">
            {status}
          </p>
        ) : null}
      </div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {initialLabel && !initialPlaceId
            ? "This is what was typed before. Search and pick a match to replace it."
            : "Search, then pick a city. You can clear it."}
        </p>
        {text || choice !== "clear" ? (
          <button type="button" className="shrink-0 text-xs text-muted-foreground hover:text-foreground" onClick={clearCity}>
            Clear
          </button>
        ) : null}
      </div>
      <span className="sr-only" aria-live="polite">
        {status}
      </span>
      <input type="hidden" name="cityAction" value={choice} />
      {choice === "set" && picked ? (
        <>
          <input type="hidden" name="cityPlaceId" value={picked.id} />
          <input type="hidden" name="cityLabel" value={picked.label} />
          <input type="hidden" name="cityLatitude" value={String(picked.latitude)} />
          <input type="hidden" name="cityLongitude" value={String(picked.longitude)} />
          <input type="hidden" name="cityCountryCode" value={picked.countryCode} />
        </>
      ) : null}
    </div>
  );
}
