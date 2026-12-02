"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CompanyListing, searchStocks } from "@/services/api";

interface SearchBarProps {
  compact?: boolean;
}

const queryCache = new Map<string, CompanyListing[]>();

export function SearchBar({ compact = false }: SearchBarProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CompanyListing[]>([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setError(null);
      setOpen(false);
      return;
    }

    const key = trimmed.toLowerCase();
    const cached = queryCache.get(key);
    if (cached) {
      setResults(cached);
      setError(
        cached.length === 0
          ? `No verified NSE/BSE company found for "${trimmed}".`
          : null
      );
      setOpen(true);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const rawList = await searchStocks(trimmed, controller.signal);
        const list = Array.isArray(rawList) ? rawList : [];
        queryCache.set(key, list);
        setResults(list);
        setError(
          list.length === 0
            ? `No verified NSE/BSE company found for "${trimmed}".`
            : null
        );
        setOpen(true);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setResults([]);
      }
    }, 60);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  function handleSelect(symbol: string) {
    setOpen(false);
    setQuery("");
    router.push(`/stock/${encodeURIComponent(symbol)}`);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (results.length > 0) {
      handleSelect(results[0].symbol);
      return;
    }
    const cleaned = query.trim().toUpperCase();
    if (cleaned) {
      setOpen(false);
      router.push(`/stock/${encodeURIComponent(cleaned)}`);
    }
  }

  return (
    <div className="relative w-full">
      <form onSubmit={handleSubmit}>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => {
            if (query.trim()) setOpen(true);
          }}
          placeholder="Search for a company"
          className={`w-full rounded-lg border border-slate-300 bg-white text-slate-900 placeholder-slate-400 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100 ${
            compact ? "px-3.5 py-2 text-sm" : "px-5 py-3.5 text-base"
          }`}
        />
      </form>

      {open && query.trim().length > 0 && (results.length > 0 || error) && (
        <div className="absolute left-0 right-0 top-full z-40 mt-1.5 max-h-80 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-xl">
          {error ? (
            <div className="px-4 py-3 text-sm bg-amber-50 text-amber-800">{error}</div>
          ) : (
            results.map((item) => (
              <button
                key={item.symbol}
                type="button"
                onClick={() => handleSelect(item.symbol)}
                className="flex w-full items-center justify-between border-b border-slate-200 px-4 py-2.5 text-left transition hover:bg-slate-50 last:border-b-0"
              >
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    {item.name}
                  </div>
                  <div className="text-xs text-slate-500">
                    {item.sector} · {item.industry}
                  </div>
                </div>
                <div className="text-right">
                  <span className="rounded bg-blue-50 border border-blue-200 px-2 py-0.5 text-xs font-semibold text-blue-700">
                    {item.exchange}: {item.symbol}
                  </span>
                </div>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
