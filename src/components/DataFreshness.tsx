import { MarketFreshness } from '../types/stock.ts';

interface DataFreshnessProps {
  freshness: MarketFreshness;
}

export default function DataFreshness({ freshness }: DataFreshnessProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600 rounded-md">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium text-slate-800">Data Source: {freshness.provider}</span>
        <span aria-hidden="true">·</span>
        <span className="font-mono tabular-nums text-slate-800">
          Quote Date: {freshness.tradingDateIst}
        </span>
        <span aria-hidden="true">·</span>
        <span>Status: {freshness.freshnessLabel}</span>
      </div>
      <div className="text-[11px] text-slate-500">{freshness.disclaimer}</div>
    </div>
  );
}
