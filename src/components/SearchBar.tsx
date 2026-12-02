import { AlertCircle, Search } from 'lucide-react';
import { KeyboardEvent, useEffect, useRef, useState } from 'react';
import { searchIndianListings } from '../../server/services/nseCatalogue.ts';
import { api } from '../services/api.ts';
import { BatchQuoteSummary, IndianCompanyListing } from '../types/stock.ts';

interface SearchBarProps {
  onSelectSymbol: (symbol: string) => void;
  placeholder?: string;
  compact?: boolean;
}

const searchCache = new Map<
  string,
  { results: IndianCompanyListing[]; rejectedReason: string | null }
>();

function isAbortError(err: unknown, signal?: AbortSignal): boolean {
  if (signal?.aborted) return true;
  return (
    (err instanceof DOMException && err.name === 'AbortError') ||
    (err instanceof Error && err.name === 'AbortError')
  );
}

export default function SearchBar({
  onSelectSymbol,
  placeholder = 'Search for a company',
  compact = false,
}: SearchBarProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<IndianCompanyListing[]>([]);
  const [rejectedReason, setRejectedReason] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [resultQuotes, setResultQuotes] = useState<Record<string, BatchQuoteSummary | null>>({});
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setRejectedReason(null);
      setLoading(false);
      setOpen(false);
      return;
    }

    const cacheKey = trimmed.toLowerCase();
    const cached = searchCache.get(cacheKey);
    if (cached) {
      setResults(cached.results);
      setRejectedReason(cached.rejectedReason);
      setActiveIndex(0);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await api.searchStocks(trimmed, controller.signal);
        if (controller.signal.aborted) return;
        const list = Array.isArray(res?.results) ? res.results : [];
        const reason = typeof res?.rejectedReason === 'string' ? res.rejectedReason : null;
        searchCache.set(cacheKey, {
          results: list,
          rejectedReason: reason,
        });
        setResults(list);
        setRejectedReason(reason);
        setActiveIndex(0);
      } catch (err) {
        if (isAbortError(err, controller.signal)) return;
        // Fallback seamlessly to the verified NSE/BSE listing catalogue on transient network blips
        const local = searchIndianListings(trimmed);
        setResults(local.results);
        setRejectedReason(local.rejectedReason ?? null);
        setActiveIndex(0);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 60);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  useEffect(() => {
    if (!open || results.length === 0) return;
    const topSymbols = results.slice(0, 10).map((r) => r.nseSymbol);
    const controller = new AbortController();
    api
      .getBatchQuotes(topSymbols, false, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted && res?.quotes) {
          setResultQuotes((prev) => ({ ...prev, ...res.quotes }));
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [open, results]);

  const choose = (symbol: string) => {
    setOpen(false);
    setQuery('');
    onSelectSymbol(symbol);
  };

  const handleKeyDown = async (e: KeyboardEvent<HTMLInputElement>) => {
    const trimmed = query.trim();
    if (!trimmed) return;

    const safeResults = Array.isArray(results) ? results : [];

    if (e.key === 'Escape') {
      setOpen(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) setOpen(true);
      setActiveIndex((prev) => Math.min(prev + 1, Math.max(0, safeResults.length - 1)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => Math.max(0, prev - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (safeResults.length > 0) {
        const target = safeResults[activeIndex] || safeResults[0];
        choose(target.nseSymbol);
        return;
      }
      setLoading(true);
      try {
        const res = await api.searchStocks(trimmed);
        const list = Array.isArray(res?.results) ? res.results : [];
        const reason = typeof res?.rejectedReason === 'string' ? res.rejectedReason : null;
        setResults(list);
        setRejectedReason(reason);
        if (list.length > 0 && !reason) {
          choose(list[0].nseSymbol);
        } else {
          setOpen(true);
        }
      } catch {
        const local = searchIndianListings(trimmed);
        setResults(local.results);
        setRejectedReason(local.rejectedReason ?? null);
        if (local.results.length > 0 && !local.rejectedReason) {
          choose(local.results[0].nseSymbol);
        } else {
          setOpen(true);
        }
      } finally {
        setLoading(false);
      }
    }
  };

  const safeResults = Array.isArray(results) ? results : [];

  return (
    <div ref={wrapperRef} className="relative w-full">
      <div className="relative flex items-center">
        <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400" />
        <input
          type="text"
          value={query}
          onFocus={() => {
            if (query.trim().length > 0) {
              setOpen(true);
            }
          }}
          onChange={(e) => {
            const nextValue = e.target.value;
            setQuery(nextValue);
            setOpen(nextValue.trim().length > 0);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          aria-label="Search for a company"
          className={`w-full rounded-lg border border-slate-300 bg-white pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600 transition-colors ${
            compact ? 'h-9' : 'h-11'
          }`}
        />
      </div>

      {open && query.trim().length > 0 && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1.5 max-h-80 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-xl">
          {loading && safeResults.length === 0 ? (
            <div className="px-4 py-3 text-xs text-slate-500">
              Verifying NSE/BSE instrument catalogue…
            </div>
          ) : rejectedReason ? (
            <div className="flex items-start gap-2.5 px-4 py-3 text-xs text-amber-800 bg-amber-50">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
              <span>{rejectedReason}</span>
            </div>
          ) : safeResults.length === 0 ? (
            <div className="px-4 py-3 text-xs text-slate-500">
              No verified NSE or BSE listing matched "{query.trim()}". Try Wipro, TCS, Infosys, HDFC Bank, Reliance, or ITC.
            </div>
          ) : (
            <ul role="listbox" className="divide-y divide-slate-100">
              {safeResults.map((item, idx) => (
                <li key={item.nseSymbol}>
                  <button
                    type="button"
                    onClick={() => choose(item.nseSymbol)}
                    onMouseEnter={() => setActiveIndex(idx)}
                    className={`flex w-full items-center justify-between gap-4 px-4 py-2.5 text-left transition-colors ${
                      idx === activeIndex ? 'bg-slate-100' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 truncate">
                        {item.companyName}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 truncate">
                        {item.sector} · {item.industry}
                      </div>
                    </div>
                    <div className="shrink-0 text-right font-mono text-xs tabular-nums">
                      <div className="flex items-center justify-end gap-2">
                        {(() => {
                          const q = resultQuotes[item.nseSymbol];
                          if (q?.currentPrice === null || q?.currentPrice === undefined) {
                            return null;
                          }
                          const pct = q.percentChange;
                          return (
                            <span className="text-slate-800 font-semibold">
                              ₹{q.currentPrice.toLocaleString('en-IN', {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                              {pct !== null && (
                                <span
                                  className={`ml-1 text-[11px] ${
                                    pct > 0
                                      ? 'text-emerald-600'
                                      : pct < 0
                                      ? 'text-rose-600'
                                      : 'text-slate-500'
                                  }`}
                                >
                                  ({pct > 0 ? '+' : ''}
                                  {pct.toFixed(2)}%)
                                </span>
                              )}
                            </span>
                          );
                        })()}
                        <span className="font-semibold text-blue-600">{item.nseSymbol}</span>
                      </div>
                      <div className="text-slate-500">
                        {item.bseCode ? `BSE ${item.bseCode}` : 'NSE Equity'}
                      </div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
