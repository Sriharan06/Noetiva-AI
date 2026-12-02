"use client";

import { StockAnalysisPayload } from "@/services/api";

function formatValue(val: number | null | undefined, suffix = "", divideBy = 1): string {
  if (val === null || val === undefined || Number.isNaN(val)) {
    return "N/A";
  }
  const scaled = val / divideBy;
  return `${scaled.toLocaleString("en-IN", { maximumFractionDigits: 2 })}${suffix}`;
}

export function StockOverview({
  data,
  refreshing = false,
  onRefreshLive,
}: {
  data: StockAnalysisPayload;
  refreshing?: boolean;
  onRefreshLive?: () => void;
}) {
  const { company, quote, fundamentals } = data;
  const cards = fundamentals.overview_cards;
  const dailyChange = quote.change_percent ?? quote.change ?? 0;
  const isPositive = dailyChange > 0;
  const isNegative = dailyChange < 0;

  const keyMetrics = [
    { label: "Market Cap", value: formatValue(cards.market_cap, " Cr", 1e7) },
    { label: "Current Price", value: quote.price !== null ? `₹${formatValue(quote.price)}` : "N/A" },
    { label: "52W High", value: cards.week_52_high !== null ? `₹${formatValue(cards.week_52_high)}` : "N/A" },
    { label: "52W Low", value: cards.week_52_low !== null ? `₹${formatValue(cards.week_52_low)}` : "N/A" },
    { label: "Stock P/E", value: formatValue(cards.pe_ratio, "x") },
    { label: "Book Value", value: cards.book_value !== null ? `₹${formatValue(cards.book_value)}` : "N/A" },
    { label: "Dividend Yield", value: formatValue(cards.dividend_yield, "%") },
    { label: "ROCE", value: formatValue(cards.roce, "%") },
    { label: "ROE", value: formatValue(cards.roe, "%") },
    { label: "EPS", value: cards.eps !== null ? `₹${formatValue(cards.eps)}` : "N/A" },
  ];

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 md:flex-row md:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900">{company.name}</h1>
            <span className="rounded border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
              NSE: {company.symbol}
            </span>
            <span className="rounded border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
              BSE: {company.bse_code}
            </span>
          </div>
          <p className="mt-1.5 text-sm text-slate-600">
            {company.sector} · {company.industry}
            {company.website ? (
              <>
                {" · "}
                <a
                  href={company.website}
                  target="_blank"
                  rel="noreferrer"
                  className="text-blue-600 hover:underline"
                >
                  {company.website}
                </a>
              </>
            ) : null}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5">
          <div className="text-left md:text-right">
            <div className="flex flex-wrap items-center gap-2.5 md:justify-end">
              <div className="tabular-nums text-3xl font-bold text-slate-900">
                {quote.price !== null ? `₹${quote.price.toLocaleString("en-IN")}` : "N/A"}
              </div>
              {quote.change !== null && (
                <span
                  aria-label={
                    isPositive
                      ? `Daily change up ${quote.change_percent?.toFixed(2) ?? "0.00"}%`
                      : isNegative
                      ? `Daily change down ${Math.abs(quote.change_percent ?? 0).toFixed(2)}%`
                      : "Daily change unchanged"
                  }
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 tabular-nums text-xs font-semibold ${
                    isPositive
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : isNegative
                      ? "border-rose-200 bg-rose-50 text-rose-700"
                      : "border-slate-200 bg-slate-50 text-slate-600"
                  }`}
                >
                  {isPositive ? (
                    <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="m5 12 7-7 7 7" />
                      <path d="M12 19V5" />
                    </svg>
                  ) : isNegative ? (
                    <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M12 5v14" />
                      <path d="m19 12-7 7-7-7" />
                    </svg>
                  ) : (
                    <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M5 12h14" />
                    </svg>
                  )}
                  <span>
                    {quote.change > 0 ? "+" : ""}
                    {quote.change.toFixed(2)} ({quote.change_percent !== null && quote.change_percent > 0 ? "+" : ""}
                    {quote.change_percent?.toFixed(2) ?? "0.00"}%)
                  </span>
                </span>
              )}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {quote.freshness_status} · {quote.latest_trading_day || "Latest"} · {quote.data_source}
            </div>
          </div>

          {onRefreshLive && (
            <button
              type="button"
              onClick={onRefreshLive}
              disabled={refreshing}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-blue-500 hover:bg-slate-50 disabled:opacity-60"
            >
              {refreshing ? "Refreshing..." : "Refresh Live Price"}
            </button>
          )}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {keyMetrics.map((metric) => (
          <div
            key={metric.label}
            className="rounded-lg border border-slate-200 bg-slate-50 p-3.5"
          >
            <div className="text-xs font-medium text-slate-500">{metric.label}</div>
            <div className="tabular-nums mt-1 text-lg font-semibold text-slate-900">
              {metric.value}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
