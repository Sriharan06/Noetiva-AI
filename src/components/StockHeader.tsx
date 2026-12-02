import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  History,
  Minus,
  RefreshCw,
} from 'lucide-react';
import { IndianCompanyListing, StockQuote } from '../types/stock.ts';

interface StockHeaderProps {
  listing: IndianCompanyListing;
  quote: StockQuote;
  savingSnapshot: boolean;
  refreshing?: boolean;
  onRefreshLive?: () => void;
  onSaveSnapshot: () => void;
}

export default function StockHeader({
  listing,
  quote,
  savingSnapshot,
  refreshing = false,
  onRefreshLive,
  onSaveSnapshot,
}: StockHeaderProps) {
  const dailyChange = quote.percentChange ?? quote.priceChange ?? 0;
  const isPositive = dailyChange > 0;
  const isNegative = dailyChange < 0;

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              {listing.companyName}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
            <span className="font-mono font-semibold text-blue-600">
              NSE: {listing.nseSymbol}
            </span>
            {listing.bseCode ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-slate-700">BSE: {listing.bseCode}</span>
              </>
            ) : listing.isin ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-slate-600">ISIN: {listing.isin}</span>
              </>
            ) : null}
            <span aria-hidden="true">·</span>
            <span>{listing.sector}</span>
            <span aria-hidden="true">·</span>
            <span>{listing.industry}</span>
            {listing.website && (
              <>
                <span aria-hidden="true">·</span>
                <a
                  href={listing.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-700 hover:underline"
                >
                  <span>{listing.website.replace(/^https?:\/\/(www\.)?/, '')}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-col items-start lg:items-end gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-3xl font-bold tabular-nums text-slate-900">
              {quote.currentPrice !== null
                ? `₹${quote.currentPrice.toLocaleString('en-IN', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}`
                : 'N/A'}
            </span>
            {(quote.priceChange !== null || quote.percentChange !== null) && (
              <span
                aria-label={
                  isPositive
                    ? `Daily change up ${quote.percentChange !== null ? `${quote.percentChange.toFixed(2)}%` : ''}`
                    : isNegative
                    ? `Daily change down ${quote.percentChange !== null ? `${Math.abs(quote.percentChange).toFixed(2)}%` : ''}`
                    : 'Daily change unchanged'
                }
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-mono text-xs font-semibold tabular-nums ${
                  isPositive
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : isNegative
                    ? 'border-rose-200 bg-rose-50 text-rose-700'
                    : 'border-slate-200 bg-slate-50 text-slate-600'
                }`}
              >
                {isPositive ? (
                  <ArrowUp className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                ) : isNegative ? (
                  <ArrowDown className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                ) : (
                  <Minus className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                )}
                <span>
                  {quote.priceChange !== null
                    ? `${quote.priceChange > 0 ? '+' : ''}${quote.priceChange.toFixed(2)} `
                    : ''}
                  {quote.percentChange !== null
                    ? `(${quote.percentChange > 0 ? '+' : ''}${quote.percentChange.toFixed(2)}%)`
                    : ''}
                </span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onRefreshLive && (
              <button
                type="button"
                disabled={refreshing}
                onClick={onRefreshLive}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-400 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                <span>{refreshing ? 'Refreshing…' : 'Refresh Live Price'}</span>
              </button>
            )}

            <button
              type="button"
              disabled={savingSnapshot}
              onClick={onSaveSnapshot}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-400 transition-colors whitespace-nowrap shrink-0"
            >
              <History className="h-3.5 w-3.5" />
              <span>{savingSnapshot ? 'Saving…' : 'Track Snapshot'}</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
