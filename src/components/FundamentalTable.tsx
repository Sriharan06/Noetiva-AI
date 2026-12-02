import { useState } from 'react';
import { FundamentalAnalysisResult, SignalStatus } from '../types/stock.ts';

interface FundamentalTableProps {
  fundamentals: FundamentalAnalysisResult;
}

export default function FundamentalTable({ fundamentals }: FundamentalTableProps) {
  const [statusFilter, setStatusFilter] = useState<'ALL' | SignalStatus>('ALL');

  const filtered = fundamentals.metrics.filter((m) =>
    statusFilter === 'ALL' ? true : m.status === statusFilter
  );

  const statusColor = (status: SignalStatus) => {
    switch (status) {
      case 'Positive':
        return 'text-emerald-700';
      case 'Negative':
        return 'text-rose-700';
      case 'Neutral':
        return 'text-amber-700';
      default:
        return 'text-slate-500';
    }
  };

  return (
    <section className="rounded-lg border border-slate-200 bg-white">
      <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            Fundamental Analysis ({fundamentals.availableCount}/{fundamentals.totalCount} Metrics)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Evaluated against {fundamentals.sectorBenchmarkProfile} sector benchmarks · Missing values shown as N/A
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1 border border-slate-200 self-start">
          {(['ALL', 'Positive', 'Neutral', 'Negative'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === tab
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab === 'ALL' ? 'All' : tab}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
              <th className="py-3 pl-5 pr-4">Metric</th>
              <th className="py-3 px-4 text-right">Value</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Sector Benchmark</th>
              <th className="py-3 px-4">Formula</th>
              <th className="py-3 pl-4 pr-5">Interpretation & Source</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-xs">
            {filtered.map((m) => (
              <tr key={m.id} className="hover:bg-slate-50 transition-colors">
                <td className="py-3 pl-5 pr-4 font-medium text-slate-900 whitespace-nowrap">
                  {m.name}
                </td>
                <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                  {m.formattedValue}
                </td>
                <td className={`py-3 px-4 font-mono font-semibold whitespace-nowrap ${statusColor(m.status)}`}>
                  {m.status}
                </td>
                <td className="py-3 px-4 text-slate-600 min-w-[170px]">
                  {m.benchmarkLabel}
                </td>
                <td className="py-3 px-4 font-mono text-[11px] text-slate-600 min-w-[180px]">
                  {m.formula}
                </td>
                <td className="py-3 pl-4 pr-5 text-slate-700 min-w-[240px]">
                  <div>{m.interpretation}</div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    {m.period} · {m.source}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
