import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Minus,
  RefreshCw,
  Search,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../services/api.ts';
import { BatchQuoteSummary, IndianCompanyListing } from '../types/stock.ts';

interface MarketScreenerProps {
  onSelectSymbol: (symbol: string) => void;
}

const LIVE_QUOTES_POLL_MS = 10_000;

function formatIstTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  } catch {
    return '--:--:--';
  }
}

export default function MarketScreener({ onSelectSymbol }: MarketScreenerProps) {
  const [scope, setScope] = useState<'all' | 'nifty500'>('all');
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

  const [quotes, setQuotes] = useState<Record<string, BatchQuoteSummary | null>>({});
  const [dirLoading, setDirLoading] = useState<boolean>(true);
  const [quotesLoading, setQuotesLoading] = useState<boolean>(false);
  const [dirError, setDirError] = useState<string | null>(null);
  const [lastSyncedIst, setLastSyncedIst] = useState<string | null>(null);

  const dirAbortRef = useRef<AbortController | null>(null);
  const quoteAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(filterText.trim());
      setPage(1);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [filterText]);

  const fetchQuotesForSymbols = useCallback(async (symbols: string[], refresh = false) => {
    if (symbols.length === 0) return;
    quoteAbortRef.current?.abort();
    const controller = new AbortController();
    quoteAbortRef.current = controller;
    setQuotesLoading(true);
    try {
      const res = await api.getBatchQuotes(symbols, refresh, controller.signal);
      if (!controller.signal.aborted && res?.quotes) {
        setQuotes((prev) => ({ ...prev, ...res.quotes }));
        if (res.fetchedAtIso) {
          setLastSyncedIst(formatIstTime(res.fetchedAtIso));
        }
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        // Keep previously loaded quotes visible on transient poll errors
      }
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
        { scope, sector, q: debouncedQuery, page, limit },
        controller.signal
      )
      .then((res) => {
        if (controller.signal.aborted) return;
        setItems(res.items);
        setSectors(res.sectors || []);
        setTotalFiltered(res.totalFiltered);
        setTotalPages(res.totalPages);
        setTotalCatalogueCount(res.totalCatalogueCount);
        setNifty500Count(res.nifty500Count);
        setDirLoading(false);

        const symbols = res.items.map((item) => item.nseSymbol);
        void fetchQuotesForSymbols(symbols, false);
      })
      .catch((err: any) => {
        if (controller.signal.aborted || err?.name === 'AbortError') return;
        setDirError(err?.message || 'Unable to load market directory.');
        setDirLoading(false);
      });

    return () => controller.abort();
  }, [scope, sector, debouncedQuery, page, limit, fetchQuotesForSymbols]);

  useEffect(() => {
    if (items.length === 0) return;
    const intervalId = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      void fetchQuotesForSymbols(
        items.map((item) => item.nseSymbol),
        false
      );
    }, LIVE_QUOTES_POLL_MS);
    return () => window.clearInterval(intervalId);
  }, [items, fetchQuotesForSymbols]);

  const startIdx = totalFiltered === 0 ? 0 : (page - 1) * limit + 1;
  const endIdx = Math.min(page * limit, totalFiltered);

  const visibleSymbols = useMemo(() => items.map((i) => i.nseSymbol), [items]);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-4 border-b border-slate-200 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-lg font-bold tracking-tight text-slate-900">
              NSE &amp; BSE Live Market Directory
            </h2>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 border border-emerald-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live 10s{lastSyncedIst ? ` · ${lastSyncedIst} IST` : ''}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Browse all {totalCatalogueCount > 0 ? totalCatalogueCount.toLocaleString('en-IN') : '2,600+'} listed NSE &amp; BSE companies with live stock prices and instant full analysis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => {
                setScope('all');
                setPage(1);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                scope === 'all'
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Companies ({totalCatalogueCount > 0 ? totalCatalogueCount.toLocaleString('en-IN') : '2,643'})
            </button>
            <button
              type="button"
              onClick={() => {
                setScope('nifty500');
                setPage(1);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                scope === 'nifty500'
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Nifty 500 ({nifty500Count > 0 ? nifty500Count.toLocaleString('en-IN') : '500'})
            </button>
          </div>

          <button
            type="button"
            onClick={() => void fetchQuotesForSymbols(visibleSymbols, true)}
            disabled={quotesLoading || visibleSymbols.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${quotesLoading ? 'animate-spin text-blue-600' : ''}`} />
            Refresh Live
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 border-b border-slate-100 bg-slate-50/60 p-4 sm:grid-cols-12">
        <div className="relative sm:col-span-6">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter by company name, NSE symbol, BSE code, or industry..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
          />
        </div>

        <div className="sm:col-span-4">
          <select
            value={sector}
            onChange={(e) => {
              setSector(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by sector"
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
          >
            <option value="All">All Sectors ({totalCatalogueCount > 0 ? totalCatalogueCount.toLocaleString('en-IN') : 'All'})</option>
            {sectors.map((s) => (
              <option key={s.sector} value={s.sector}>
                {s.sector} ({s.count})
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <select
            value={limit}
            onChange={(e) => {
              setLimit(Number(e.target.value));
              setPage(1);
            }}
            aria-label="Rows per page"
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
          >
            <option value={25}>25 / page</option>
            <option value={50}>50 / page</option>
          </select>
        </div>
      </div>

      {dirError ? (
        <div className="p-8 text-center text-sm text-rose-600">{dirError}</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 pl-4 pr-2 w-12">#</th>
                <th className="px-3 py-3">Company</th>
                <th className="px-3 py-3">Symbol / BSE</th>
                <th className="hidden md:table-cell px-3 py-3">Sector</th>
                <th className="px-3 py-3 text-right">Stock Value (₹)</th>
                <th className="px-3 py-3 text-right">Day Change</th>
                <th className="py-3 pl-3 pr-4 text-right">Analysis</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {dirLoading ? (
                Array.from({ length: 8 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td className="py-3 pl-4 pr-2"><div className="h-3.5 w-6 rounded bg-slate-200" /></td>
                    <td className="px-3 py-3"><div className="h-4 w-48 rounded bg-slate-200" /></td>
                    <td className="px-3 py-3"><div className="h-3.5 w-20 rounded bg-slate-200" /></td>
                    <td className="hidden md:table-cell px-3 py-3"><div className="h-3.5 w-28 rounded bg-slate-200" /></td>
                    <td className="px-3 py-3 text-right"><div className="ml-auto h-4 w-20 rounded bg-slate-200" /></td>
                    <td className="px-3 py-3 text-right"><div className="ml-auto h-5 w-16 rounded bg-slate-200" /></td>
                    <td className="py-3 pl-3 pr-4 text-right"><div className="ml-auto h-7 w-20 rounded bg-slate-200" /></td>
                  </tr>
                ))
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-500">
                    No matching companies found. Try clearing the search filter or switching to All Companies.
                  </td>
                </tr>
              ) : (
                items.map((item, idx) => {
                  const q = quotes[item.nseSymbol];
                  const price = q?.currentPrice ?? null;
                  const pct = q?.percentChange ?? null;
                  const chg = q?.priceChange ?? null;
                  const isUp = pct !== null && pct > 0;
                  const isDown = pct !== null && pct < 0;

                  return (
                    <tr
                      key={item.nseSymbol}
                      onClick={() => onSelectSymbol(item.nseSymbol)}
                      className="cursor-pointer transition-colors hover:bg-blue-50/40"
                    >
                      <td className="py-3 pl-4 pr-2 font-mono text-slate-400">
                        {(page - 1) * limit + idx + 1}
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-semibold text-slate-900">{item.companyName}</div>
                        <div className="mt-0.5 text-[11px] text-slate-500">{item.industry}</div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-mono font-semibold text-slate-800">{item.nseSymbol}</div>
                        {item.bseCode && (
                          <div className="mt-0.5 text-[11px] text-slate-400">BSE: {item.bseCode}</div>
                        )}
                      </td>
                      <td className="hidden md:table-cell px-3 py-3 text-slate-600">
                        {item.sector}
                      </td>
                      <td className="px-3 py-3 text-right font-mono font-semibold text-slate-900">
                        {price !== null ? (
                          `₹${price.toLocaleString('en-IN', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}`
                        ) : quotesLoading && q === undefined ? (
                          <span className="inline-block h-3.5 w-16 animate-pulse rounded bg-slate-200 align-middle" />
                        ) : (
                          <span className="text-slate-400">N/A</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right">
                        {pct !== null ? (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold ${
                              isUp
                                ? 'bg-emerald-50 text-emerald-700'
                                : isDown
                                  ? 'bg-rose-50 text-rose-700'
                                  : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {isUp ? (
                              <TrendingUp className="h-3 w-3" />
                            ) : isDown ? (
                              <TrendingDown className="h-3 w-3" />
                            ) : (
                              <Minus className="h-3 w-3" />
                            )}
                            {pct > 0 ? '+' : ''}
                            {pct.toFixed(2)}%
                            {chg !== null ? ` (${chg > 0 ? '+' : ''}${chg.toFixed(2)})` : ''}
                          </span>
                        ) : (
                          <span className="text-slate-400">--</span>
                        )}
                      </td>
                      <td className="py-3 pl-3 pr-4 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectSymbol(item.nseSymbol);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-600 hover:text-white"
                        >
                          Analyze
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-xs text-slate-600 sm:flex-row">
        <div>
          Showing <span className="font-semibold text-slate-900">{startIdx}</span>–
          <span className="font-semibold text-slate-900">{endIdx}</span> of{' '}
          <span className="font-semibold text-slate-900">{totalFiltered.toLocaleString('en-IN')}</span> companies
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1 || dirLoading}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Prev
          </button>
          <span className="font-mono text-xs text-slate-700">
            Page {page} / {totalPages}
          </span>
          <button
            type="button"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages || dirLoading}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            Next
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </section>
  );
}
