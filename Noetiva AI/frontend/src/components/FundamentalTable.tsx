"use client";

import { FundamentalMetric } from "@/services/api";

const STATUS_BADGE: Record<FundamentalMetric["status"], string> = {
  positive: "bg-emerald-50 text-emerald-800 border-emerald-200",
  negative: "bg-rose-50 text-rose-800 border-rose-200",
  neutral: "bg-amber-50 text-amber-800 border-amber-200",
  unavailable: "bg-slate-100 text-slate-600 border-slate-200",
};

export function FundamentalTable({
  metrics,
  availableCount,
  totalCount,
}: {
  metrics: FundamentalMetric[];
  availableCount: number;
  totalCount: number;
}) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Fundamental Analysis ({availableCount}/{totalCount} Metrics Verified)
          </h2>
          <p className="text-xs text-slate-500">
            Sector-benchmarked financial ratios sourced from Alpha Vantage filings.
          </p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[780px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-600">
              <th className="py-3 pl-3 pr-4">Metric</th>
              <th className="py-3 pr-4">Value</th>
              <th className="py-3 pr-4">Benchmark</th>
              <th className="py-3 pr-4">Status</th>
              <th className="py-3 pr-4">Formula & Period</th>
              <th className="py-3 pr-3">Interpretation</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {metrics.map((m) => (
              <tr key={m.key} className="hover:bg-slate-50">
                <td className="py-3 pl-3 pr-4 font-medium text-slate-900">{m.name}</td>
                <td className="tabular-nums py-3 pr-4 font-semibold text-blue-700">
                  {m.display_value}
                </td>
                <td className="py-3 pr-4 text-xs text-slate-600">{m.benchmark}</td>
                <td className="py-3 pr-4">
                  <span
                    className={`inline-block rounded border px-2 py-0.5 text-xs font-medium capitalize ${
                      STATUS_BADGE[m.status]
                    }`}
                  >
                    {m.status}
                  </span>
                </td>
                <td className="py-3 pr-4 text-xs text-slate-600">
                  <div>{m.formula}</div>
                  <div className="text-[11px] text-slate-500">
                    {m.period} · {m.source}
                  </div>
                </td>
                <td className="py-3 pr-3 text-xs text-slate-700">{m.interpretation}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
