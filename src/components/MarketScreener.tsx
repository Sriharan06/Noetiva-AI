import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Filter,
  Minus,
  RefreshCw,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../services/api.ts';
import { BatchQuoteSummary, IndianCompanyListing } from '../types/stock.ts';

interface MarketScreenerProps {
  onSelectSymbol: (symbol: string) => void;
}

const LIVE_QUOTES_POLL_MS = 15_000;

export default function MarketScreener({ onSelectSymbol }: MarketScreenerProps) {
  const [scope, setScope] = useState<'nifty500' | 'all'>('nifty500');
  const [sector, setSector] = useState<string>('All');
  const [filterText, setFilterText] = useState<string>('');
  const [debouncedQuery, setDebouncedQuery] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(25);

  const [items, setItems] = useState<IndianCompanyListing[]>([]);
  const [sectors, setSectors] = useState<Array<{ sector: string; count: number }>>([]);
  const [totalFiltered, setTotalFiltered] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [totalCatalogueCount, setTotalCatalogueCount] = useState<number>(0);
  const [nifty500Count, setNifty500Count] = useState<number>(0);

  const [dirLoading, setDirLoading] = useState<boolean>(true);
  const [dirError, setDirError] = useState<string | null>(null);
  const [quotes, setQuotes] = useState<Record<string, BatchQuoteSummary | null>>({});
  const [quotesLoading, setQuotesLoading] = useState<boolean>(false);
  const [lastSyncedIst, setLastSyncedIst] = useState<string | null>(null);

  const dirAbortRef = useRef<AbortController | null>(null);
  const quoteAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedQuery(filterText.trim());
      setPage(1);
    }, 180);
    return () => window.clearTimeout(t);
  }, [filterText]);

  const fetchQuotesForSymbols = useCallback(async (symbols: string[], refresh = false) => {
    if (symbols.length === 0) return;
    quoteAbortRef.current?.abort();
    const controller = new AbortController();
    quoteAbortRef.current = controller;
    setQuotesLoading(true);
    try {
      const res = await api.getBatchQuotes(symbols, refresh, controller.signal);
      if (controller.signal.aborted) return;
      setQuotes((prev) => ({ ...prev, ...res.quotes }));
      const synced = new Date(res.fetchedAtIso).toLocaleTimeString('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      });
      setLastSyncedIst(synced);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
    } finally {
      if (!controller.signal.aborted) {
        setQuotesLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    dirAbortRef.current?.abort();
    const controller = new AbortController();
    dirAbortRef.current = controller;
    setDirLoading(true);
    setDirError(null);

    api
      .getMarketDirectory(
        {
          scope,
          sector,
          q: debouncedQuery,
          page,
          limit,
        },
        controller.signal
      )
      .then((res) => {
        if (controller.signal.aborted) return;
        setItems(res.items);
        setSectors(res.sectors);
        setTotalFiltered(res.totalFiltered);
        setTotalPages(res.totalPages);
        setTotalCatalogueCount(res.totalCatalogueCount);
        setNifty500Count(res.nifty500Count);
        setDirLoading(false);

        const symbols = res.items.map((item) => item.nseSymbol);
        fetchQuotesForSymbols(symbols, false);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setDirError(err instanceof Error ? err.message : 'Failed to load company directory');
        setDirLoading(false);
      });

    return () => controller.abort();
  }, [scope, sector, debouncedQuery, page, limit, fetchQuotesForSymbols]);

  useEffect(() => {
    if (items.length === 0) return;
    const symbols = items.map((item) => item.nseSymbol);
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchQuotesForSymbols(symbols, true);
      }
    }, LIVE_QUOTES_POLL_MS);
    return () => window.clearInterval(timer);
  }, [items, fetchQuotesForSymbols]);

  const visibleQuotes = items
    .map((i) => quotes[i.nseSymbol])
    .filter((q): q is BatchQuoteSummary => Boolean(q));
  const anyLiveFeed = visibleQuotes.some((q) =>
    q.freshnessLabel.toLowerCase().includes('live')
  );
  const sampleCloseDate = visibleQuotes.find((q) => q.tradingDateIst)?.tradingDateIst || null;

  const startIdx = totalFiltered === 0 ? 0 : (page - 1) * limit + 1;
  const endIdx = Math.min(totalFiltered, page * limit);

  return (
    <section className="mt-10 rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 px-4 py-4 sm:px-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-base sm:text-lg font-semibold text-slate-900">
                NSE & BSE Live Market Screener
              </h2>
              {visibleQuotes.length === 0 || anyLiveFeed ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live Market{lastSyncedIst ? ` · ${lastSyncedIst} IST` : ''}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                  Official Market Close{sampleCloseDate ? ` · ${sampleCloseDate}` : ''}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Browse all {nifty500Count > 0 ? nifty500Count : '500+'} Nifty 500 constituents or all{' '}
              {totalCatalogueCount > 0 ? totalCatalogueCount.toLocaleString('en-IN') : '2,600+'}{' '}
              listed Indian equities with live prices. Click any company for full analysis.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setScope('nifty500');
                  setSector('All');
                  setPage(1);
                }}
                className={`rounded-md px-3 py-1.5 font-medium transition-colors ${
                  scope === 'nifty500'
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Nifty 500 ({nifty500Count || '500+'})
              </button>
              <button
                type="button"
                onClick={() => {
                  setScope('all');
                  setSector('All');
                  setPage(1);
                }}
                className={`rounded-md px-3 py-1.5 font-medium transition-colors ${
                  scope === 'all'
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All NSE / BSE ({totalCatalogueCount || '2,600+'})
              </button>
            </div>

            <button
              type="button"
              disabled={quotesLoading || items.length === 0}
              onClick={() => fetchQuotesForSymbols(items.map((i) => i.nseSymbol), true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${quotesLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        <div className="mt-3.5 flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Filter className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Filter companies by name, NSE symbol, BSE code, or industry..."
              aria-label="Filter market directory"
              className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={sector}
              onChange={(e) => {
                setSector(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by sector"
              className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-700 focus:border-blue-600 focus:outline-none"
            >
              <option value="All">All Sectors</option>
              {sectors.map((s) => (
                <option key={s.sector} value={s.sector}>
                  {s.sector} ({s.count})
                </option>
              ))}
            </select>

            <select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
              }}
              aria-label="Rows per page"
              className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-700 focus:border-blue-600 focus:outline-none"
            >
              <option value={25}>25 / page</option>
              <option value={50}>50 / page</option>
            </select>
          </div>
        </div>
      </div>

      {dirError ? (
        <div className="p-6 text-center text-xs text-rose-600">{dirError}</div>
      ) : dirLoading && items.length === 0 ? (
        <div className="p-6 space-y-2.5">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="h-10 rounded bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-500">
          No companies matched your filter. Try clearing the search or switching to All NSE / BSE.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <th className="py-2.5 pl-4 pr-2 sm:pl-6 w-12">#</th>
                <th className="py-2.5 px-3">Company</th>
                <th className="py-2.5 px-3">Symbol</th>
                <th className="py-2.5 px-3 hidden md:table-cell">Sector</th>
                <th className="py-2.5 px-3 text-right">Stock Value (₹)</th>
                <th className="py-2.5 px-3 text-right">Day Change</th>
                <th className="py-2.5 pl-3 pr-4 sm:pr-6 text-right">Analysis</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item, idx) => {
                const q = quotes[item.nseSymbol];
                const pct = q?.percentChange ?? null;
                const chg = q?.priceChange ?? null;
                const isPos = (pct ?? chg ?? 0) > 0;
                const isNeg = (pct ?? chg ?? 0) < 0;
                const rowNum = (page - 1) * limit + idx + 1;

                return (
                  <tr
                    key={item.nseSymbol}
                    onClick={() => onSelectSymbol(item.nseSymbol)}
                    className="cursor-pointer transition-colors hover:bg-blue-50/50"
                  >
                    <td className="py-2.5 pl-4 pr-2 sm:pl-6 font-mono text-slate-400 tabular-nums">
                      {rowNum}
                    </td>
                    <td className="py-2.5 px-3 max-w-[260px]">
                      <div className="font-medium text-slate-900 truncate">{item.companyName}</div>
                      <div className="text-[11px] text-slate-500 truncate md:hidden">
                        {item.sector}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono">
                      <span className="font-semibold text-blue-700">{item.nseSymbol}</span>
                      {item.bseCode && (
                        <span className="ml-1.5 text-[11px] text-slate-400">
                          · {item.bseCode}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 hidden md:table-cell">
                      <div>{item.sector}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                      {q?.currentPrice !== null && q?.currentPrice !== undefined ? (
                        `₹${q.currentPrice.toLocaleString('en-IN', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}`
                      ) : quotesLoading && q === undefined ? (
                        <span className="inline-block h-4 w-16 rounded bg-slate-100 animate-pulse align-middle" />
                      ) : (
                        <span className="text-slate-400 font-normal">N/A</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {pct !== null ? (
                        <span
                          className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                            isPos
                              ? 'bg-emerald-50 text-emerald-700'
                              : isNeg
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {isPos ? (
                            <ArrowUp className="h-3 w-3" />
                          ) : isNeg ? (
                            <ArrowDown className="h-3 w-3" />
                          ) : (
                            <Minus className="h-3 w-3" />
                          )}
                          {pct > 0 ? '+' : ''}
                          {pct.toFixed(2)}%
                        </span>
                      ) : quotesLoading && q === undefined ? (
                        <span className="inline-block h-4 w-12 rounded bg-slate-100 animate-pulse align-middle" />
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-2.5 pl-3 pr-4 sm:pr-6 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectSymbol(item.nseSymbol);
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-blue-700 hover:border-blue-300 hover:bg-blue-50"
                      >
                        <span>Analyze</span>
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-col gap-2 border-t border-slate-200 px-4 py-3 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="font-mono tabular-nums">
          Showing {startIdx.toLocaleString('en-IN')}–{endIdx.toLocaleString('en-IN')} of{' '}
          {totalFiltered.toLocaleString('en-IN')} companies
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span>Prev</span>
          </button>
          <span className="font-mono tabular-nums text-slate-700">
            Page {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            <span>Next</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </section>
  );
}
