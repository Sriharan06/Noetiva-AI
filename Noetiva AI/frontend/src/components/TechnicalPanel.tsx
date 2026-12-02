"use client";

import { TechnicalIndicator } from "@/services/api";

const SIGNAL_STYLES: Record<TechnicalIndicator["signal"], string> = {
  bullish: "text-emerald-800 bg-emerald-50 border-emerald-200",
  bearish: "text-rose-800 bg-rose-50 border-rose-200",
  neutral: "text-amber-800 bg-amber-50 border-amber-200",
  unavailable: "text-slate-600 bg-slate-100 border-slate-200",
};

export function TechnicalPanel({
  indicators,
  availableBars,
}: {
  indicators: TechnicalIndicator[];
  availableBars: number;
}) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6">
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-slate-900">
          Technical Indicators ({availableBars} Daily Sessions)
        </h2>
        <p className="text-xs text-slate-500">
          Computed strictly from Alpha Vantage historical OHLCV bars. Indicators requiring longer history are skipped when unavailable.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {indicators.map((ind) => (
          <div
            key={ind.name}
            className="flex items-start justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4"
          >
            <div>
              <div className="text-sm font-semibold text-slate-900">{ind.name}</div>
              <div className="mt-1 text-xs text-slate-600">{ind.interpretation}</div>
            </div>
            <div className="text-right">
              <div className="tabular-nums text-sm font-bold text-slate-900">
                {ind.display_value}
              </div>
              <span
                className={`mt-1 inline-block rounded border px-2 py-0.5 text-[11px] font-medium capitalize ${
                  SIGNAL_STYLES[ind.signal]
                }`}
              >
                {ind.signal}
              </span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
